import { NitroModules } from 'nitro-modules'
import { installErrors, type DevLoadingView } from 'react-nitro-dev'
import { Networking } from 'react-nitro-networking'
import { createHMR, type Update } from './hmr'

declare global {
  function __reload(): void
  var __REACT_DEVTOOLS_GLOBAL_HOOK__: { onCommitFiberRoot(...args: unknown[]): void }
}

const server = 'localhost:8081'
const loadingView = NitroModules.createHybridObject<DevLoadingView>('DevLoadingView')
let applyUpdate: ReturnType<typeof createHMR>
let sequence = 0
let reloading = false
let rendering = false
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
const cleanup = new Set<() => void>()
globalThis.__nitroDev = { reload, cleanup }
cleanup.add(installErrors(`http://${server}`))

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
  if (reloading === true) return
  reloading = true
  if (reconnectTimer !== undefined) clearTimeout(reconnectTimer)
  // Remove native listeners before Hermes destroys their JS callbacks.
  cleanup.forEach((dispose) => dispose())
  cleanup.clear()
  loadingView.show('reload')
  globalThis.__reload()
}

// Fetch the first bundle over HTTP, then receive patches over WebSocket.
function connect(reconnecting = false) {
  const socket = Networking.createWebSocket(`ws://${server}/hmr`)
  const listeners = [
    socket.addOnMessageReceivedListener((data) => {
      if (reloading === true) return
      const update: Update | { type: 'Connected'; clientId: string } = JSON.parse(data as string)
      if (update.type === 'Connected') {
        if (reconnecting === true) return reload()
        start(update.clientId).finally(() => socket.send('ready')).catch(console.error)
        return
      }
      if (update.type === 'BuildError') {
        loadingView.hide()
        console.error(update.message)
        return
      }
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
    }),
    socket.addOnErrorListener((error) => {
      loadingView.hide()
      console.error(error)
    }),
    socket.addOnClosedListener(() => {
      cleanup.delete(disconnect)
      listeners.forEach((listener) => listener.remove())
      if (reloading === false) reconnectTimer = setTimeout(() => connect(true), 1000)
    }),
  ]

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
    const response = await fetch(`http://${server}/app.js?clientId=${clientId}`)
    if (response.ok === false) throw new Error(await response.text())
    rendering = true
    globalThis.eval(await response.text())
  } catch (error) {
    loadingView.hide()
    throw error
  }
}

connect()
