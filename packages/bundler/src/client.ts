import { NitroModules } from 'nitro-modules'
import { Networking } from 'react-nitro-networking'
import type { DevLoadingView } from 'react-nitro-renderer'
import { DevRuntime } from 'rolldown/experimental/runtime'
import type { BindingClientHmrUpdate } from 'rolldown/experimental'
import { refreshBoundary, performReactRefresh, type RefreshBoundary } from './refresh'

export type Update = Exclude<BindingClientHmrUpdate['update'], { type: 'Noop' }>
type AcceptCallback = (exports: Record<string, any>) => void

class HotContext {
  callbacks = new Map<string, AcceptCallback[]>()
  cleanup: (() => void)[] = []

  constructor(readonly id: string) {}

  accept(dependency: string | AcceptCallback = this.id, callback: AcceptCallback = () => {}) {
    const id = typeof dependency === 'string' ? dependency : this.id
    const handler = typeof dependency === 'function' ? dependency : callback
    this.callbacks.set(id, [...(this.callbacks.get(id) ?? []), handler])
  }

  dispose(callback: () => void) {
    this.cleanup.push(callback)
  }
}

declare global {
  var __rolldown_runtime__: DevRuntime
  function __reload(): void
  interface ImportMeta {
    hot?: Pick<HotContext, 'accept' | 'dispose'>
  }
}

const server = 'http://localhost:8081'
const loadingView = NitroModules.createHybridObject<DevLoadingView>('DevLoadingView')
const runtime = new DevRuntime(`${Date.now()}-${Math.random()}`)
const contexts = new Map<string, HotContext>()
globalThis.__rolldown_runtime__ = runtime
runtime.hooks = {
  createModuleHotContext(id) {
    const context = new HotContext(id)
    contexts.set(id, context)
    return context
  },
  onModuleCacheRemoval(id) {
    contexts.delete(id)
  },
}

function apply(update: Extract<Update, { type: 'Patch' }>) {
  const affected = new Set<string>()
  const callbacks: (() => void)[] = []
  const boundaries = new Map<string, RefreshBoundary>()

  function accept(id: string, importer = id) {
    const handlers = contexts.get(importer)?.callbacks.get(id)
    if (!handlers) return false
    callbacks.push(() => handlers.forEach((handler) => handler(runtime.loadExports(id))))
    return true
  }

  function visit(id: string, ancestors: string[] = []): boolean {
    if (!runtime.isExecuted(id)) return true
    if (ancestors.includes(id)) return false
    if (affected.has(id)) return true
    affected.add(id)

    if (accept(id)) return true
    const boundary = refreshBoundary(id, runtime.loadExports(id))
    if (boundary) {
      boundaries.set(id, boundary)
      return true
    }
    const importers = runtime.getImporters(id)
    return importers.length > 0 && importers.every((importer) =>
      accept(id, importer) || visit(importer, [...ancestors, id]),
    )
  }

  if (!update.changedIds.every((id) => visit(id))) return false
  globalThis.eval(update.code)
  if ([...affected].some((id) => !runtime.hasFactory(id))) return false
  for (const id of affected) contexts.get(id)?.cleanup.forEach((dispose) => dispose())
  for (const id of affected) runtime.removeModuleCache(id)
  for (const id of affected) runtime.initModule(id)
  for (const [id, previous] of boundaries) {
    const next = refreshBoundary(id, runtime.loadExports(id))
    if (!next || next.size !== previous.size) return false
    for (const [name, family] of previous) {
      if (!next.has(name) || next.get(name) !== family) return false
    }
  }
  callbacks.forEach((callback) => callback())
  performReactRefresh()
  return true
}

let sequence = 0
let reloading = false
let reconnectTimer: ReturnType<typeof setTimeout> | undefined
const cleanup = new Set<() => void>()
globalThis.__nitroDev = { reload, cleanup }

function reload() {
  if (reloading) return
  reloading = true
  if (reconnectTimer !== undefined) clearTimeout(reconnectTimer)
  cleanup.forEach((dispose) => dispose())
  cleanup.clear()
  loadingView.show('reload')
  globalThis.__reload()
}

function connect(reconnecting = false) {
  const socket = Networking.createWebSocket('ws://localhost:8081/hmr')
  const listeners = [
    socket.addOnMessageReceivedListener((data) => {
      if (reloading) return
      try {
        const update: Update | { type: 'Connected'; clientId: string } = JSON.parse(data as string)
        if (update.type === 'Connected') {
          if (reconnecting) return reload()
          start(update.clientId).finally(() => socket.send('ready')).catch(console.error)
          return
        }
        if (update.type === 'FullReload' || update.seq !== sequence + 1) return reload()
        loadingView.show('refresh')
        if (!apply(update)) return reload()
        sequence = update.seq
        socket.send(update.filename).catch(console.error)
        loadingView.hide()
      } catch (error) {
        console.error(error)
        reload()
      }
    }),
    socket.addOnErrorListener(console.error),
    socket.addOnClosedListener(() => {
      cleanup.delete(disconnect)
      listeners.forEach((listener) => listener.remove())
      if (!reloading) reconnectTimer = setTimeout(() => connect(true), 1000)
    }),
  ]

  function disconnect() {
    listeners.forEach((listener) => listener.remove())
    socket.close()
  }
  cleanup.add(disconnect)
}

async function start(clientId: string) {
  loadingView.show('reload')
  try {
    const response = await fetch(`${server}/app.js?clientId=${clientId}`)
    if (!response.ok) throw new Error(await response.text())
    const source = await response.text()
    globalThis.eval(source)
  } finally {
    loadingView.hide()
  }
}

connect()
