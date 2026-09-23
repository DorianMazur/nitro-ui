import { NitroModules } from 'nitro-modules'
import { installErrors, reloadRuntime, type DevBundles, type DevErrors, type DevLoadingView, type DevToast } from 'react-nitro-dev'
import { Networking } from 'react-nitro-networking'
import { createHMR, type Update } from './hmr'

declare global {
  var __REACT_DEVTOOLS_GLOBAL_HOOK__: { onCommitFiberRoot(...args: unknown[]): void }
}

const server = 'localhost:8081'
const serverURL = `http://${server}`
const loadingView = NitroModules.createHybridObject<DevLoadingView>('DevLoadingView')
const bundles = NitroModules.createHybridObject<DevBundles>('DevBundles')
const toast = NitroModules.createHybridObject<DevToast>('DevToast')
const errors = NitroModules.createHybridObject<DevErrors>('DevErrors')
let applyUpdate: ReturnType<typeof createHMR>
let sequence = 0
let reloading = false
let rendering = false
let online = false
let started = false
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
const cleanup = new Set<() => void>()
cleanup.add(installErrors(serverURL))
cleanup.add(() => bundles.hideLauncher())
cleanup.add(() => toast.hide())

// React Refresh installed this hook; the renderer reports each commit to it.
const hook = globalThis.__REACT_DEVTOOLS_GLOBAL_HOOK__
const onCommitFiberRoot = hook.onCommitFiberRoot
hook.onCommitFiberRoot = (...args) => {
  // The loading view stays until the new bundle commits its first views.
  if (rendering === true) {
    rendering = false
    loadingView.hide()
  }
  onCommitFiberRoot.apply(hook, args)
}

function reload() {
  // A new runtime could only show the launcher while the server is unreachable.
  if (online === true) restart()
}

function restart() {
  if (reloading === true) return
  if (reloadRuntime() === false) return console.warn('Full reload needs a reload API in react-nitro-runtime.')
  reloading = true
  if (reconnectTimer !== undefined) clearTimeout(reconnectTimer)
  // Remove native listeners before Hermes destroys their JS callbacks.
  cleanup.forEach((dispose) => dispose())
  cleanup.clear()
  loadingView.show('reload')
}

// Fetch the first bundle over HTTP, then receive patches over WebSocket.
function connect(reconnecting = false) {
  const socket = Networking.createWebSocket(`ws://${server}/hmr`)
  let clientId = ''
  const load = () => start(clientId).finally(() => socket.send('ready')).catch(console.error)
  const listeners = [
    // A throw here would escape into native code and abort the app.
    socket.addOnMessageReceivedListener((data) => {
      try {
        receive(data)
      } catch (error) {
        console.error(error)
      }
    }),
    // Also called when connecting fails or the server stops.
    socket.addOnClosedListener(() => {
      cleanup.delete(disconnect)
      listeners.forEach((listener) => listener.remove())
      if (reloading === true) return
      loadingView.hide()
      // Without an app, list saved bundles; with one, show the lost connection once.
      if (started === false) bundles.showLauncher(openSaved)
      else if (online === true) showDisconnected()
      online = false
      reconnectTimer = setTimeout(() => connect(true), 1000)
    }),
  ]

  function receive(data: string | ArrayBuffer) {
    if (reloading === true) return
    const update: Update | { type: 'Connected'; clientId: string } = JSON.parse(data as string)
    if (update.type === 'Connected') {
      online = true
      if (reconnecting === true) return reload()
      clientId = update.clientId
      return load()
    }
    if (update.type === 'BuildError') return errors.showBuildError(update.title, update.message)
    errors.hideBuildError()
    // Nothing ran yet, so a fixed first build loads without a new runtime.
    if (update.type === 'FullReload' && started === false) return load()
    // A missed patch leaves the module registry out of sync.
    if (update.type === 'FullReload' || update.seq !== sequence + 1) return reload()
    loadingView.show('refresh')
    try {
      if (applyUpdate(update) === false) return reload()
      sequence = update.seq
      socket.send(update.filename).catch(console.error)
      loadingView.hide()
    } catch (error) {
      console.error(error)
      reload()
    }
  }

  function disconnect() {
    listeners.forEach((listener) => listener.remove())
    socket.close()
  }
  cleanup.add(disconnect)
}

async function start(clientId: string) {
  applyUpdate = createHMR(clientId)
  loadingView.show('reload')
  try {
    const response = await fetch(`${serverURL}/app.js?clientId=${clientId}`)
    // The server answers 500 with the build error until the app builds.
    if (response.status === 500) {
      const failure: { title: string; message: string } = JSON.parse(await response.text())
      return errors.showBuildError(failure.title, failure.message)
    }
    if (response.ok === false) throw new Error(await response.text())
    const code = await response.text()
    run(code)
    // Save only bundles that evaluated without throwing.
    bundles.save(serverURL, code)
  } catch (error) {
    loadingView.hide()
    throw error
  }
}

// The pill opens the saved bundles over the running app.
function showDisconnected() {
  toast.show('Disconnected', 'wifi.slash', () => {
    toast.hide()
    bundles.showLauncher(openSaved, showDisconnected)
  })
}

// Runs a saved bundle while the dev server is unreachable.
function openSaved(url: string) {
  // A running app needs a fresh runtime; the next client opens the pick.
  if (started === true) {
    bundles.openAfterRestart(url)
    return restart()
  }
  bundles.hideLauncher()
  applyUpdate = createHMR('saved')
  try {
    run(bundles.read(url))
  } catch (error) {
    console.error(error)
  }
  showDisconnected()
}

function run(code: string) {
  started = true
  rendering = true
  globalThis.eval(code)
}

connect()
