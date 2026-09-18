import { NitroModules } from 'nitro-modules'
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
async function poll() {
  const updates: Update[] = await fetch(`${server}/updates?clientId=${runtime.clientId}&after=${sequence}`)
    .then((response) => response.text())
    .then(JSON.parse)
    .catch((error) => {
      console.error(error)
      return []
    })

  let reload = false
  try {
    for (const update of updates) {
      if (update.type === 'FullReload' || update.seq !== sequence + 1) {
        reload = true
        break
      }
      loadingView.show('refresh')
      if (!apply(update)) {
        reload = true
        break
      }
      sequence = update.seq
    }
  } catch (error) {
    console.error(error)
    reload = true
  }
  if (reload) {
    loadingView.show('reload')
    return globalThis.__reload()
  }
  if (updates.length > 0) loadingView.hide()
  setTimeout(poll, 1000)
}

async function start() {
  loadingView.show('reload')
  try {
    const response = await fetch(`${server}/app.js?clientId=${runtime.clientId}`)
    if (!response.ok) throw new Error(await response.text())
    const source = await response.text()
    // Keep polling if application code throws during startup.
    setTimeout(poll, 1000)
    globalThis.eval(source)
  } finally {
    loadingView.hide()
  }
}

start().catch(console.error)
