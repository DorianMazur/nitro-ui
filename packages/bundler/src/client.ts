import 'react-nitro-runtime'
import { DevRuntime } from 'rolldown/experimental/runtime'
import type { BindingClientHmrUpdate } from 'rolldown/experimental'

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

  function visit(id: string, ancestors = new Set<string>()): boolean {
    if (!runtime.isExecuted(id)) return true
    if (ancestors.has(id)) return false
    if (affected.has(id)) return true
    affected.add(id)

    function accept(contextId: string) {
      const handlers = contexts.get(contextId)?.callbacks.get(id)
      if (!handlers) return false
      callbacks.push(() => handlers.forEach((handler) => handler(runtime.loadExports(id))))
      return true
    }

    if (accept(id)) return true
    const importers = runtime.getImporters(id)
    return importers.length > 0 && importers.every((importer) =>
      accept(importer) || visit(importer, new Set([...ancestors, id])),
    )
  }

  if (!update.changedIds.every((id) => visit(id))) return false
  globalThis.eval(update.code)
  if ([...affected].some((id) => !runtime.hasFactory(id))) return false
  for (const id of affected) contexts.get(id)?.cleanup.forEach((dispose) => dispose())
  for (const id of affected) runtime.removeModuleCache(id)
  for (const id of affected) runtime.initModule(id)
  callbacks.forEach((callback) => callback())
  return true
}

let sequence = 0
async function poll() {
  const updates: Update[] | undefined = await fetch(`${server}/updates?clientId=${runtime.clientId}&after=${sequence}`)
    .then((response) => response.json())
    .catch(console.error)

  if (updates) {
    try {
      for (const update of updates) {
        if (update.type === 'FullReload' || update.seq !== sequence + 1 || !apply(update)) {
          globalThis.__reload()
          return
        }
        sequence = update.seq
      }
    } catch (error) {
      console.error(error)
      globalThis.__reload()
      return
    }
  }
  setTimeout(poll, 1000)
}

fetch(`${server}/main.js?clientId=${runtime.clientId}`)
  .then(async (response) => {
    if (!response.ok) throw new Error(await response.text())
    const source = await response.text()
    setTimeout(poll, 1000)
    globalThis.eval(source)
  })
  .catch(console.error)
