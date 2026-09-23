import { DevRuntime } from 'rolldown/experimental/runtime'
import type { BindingClientHmrUpdate } from 'rolldown/experimental'
import { refreshBoundary, performReactRefresh, type RefreshBoundary } from './refresh'

export type Update = Exclude<BindingClientHmrUpdate['update'], { type: 'Noop' }> | { type: 'BuildError'; title: string; message: string }
type AcceptCallback = (exports: Record<string, unknown>) => void

class HotContext {
  callbacks = new Map<string, AcceptCallback[]>()
  disposers: (() => void)[] = []

  constructor(readonly id: string) {}

  accept(dependency: string | AcceptCallback = this.id, callback: AcceptCallback = () => {}) {
    const id = typeof dependency === 'string' ? dependency : this.id
    const handler = typeof dependency === 'function' ? dependency : callback
    this.callbacks.set(id, [...(this.callbacks.get(id) ?? []), handler])
  }

  dispose(callback: () => void) {
    this.disposers.push(callback)
  }
}

declare global {
  var __rolldown_runtime__: DevRuntime
  interface ImportMeta {
    hot?: Pick<HotContext, 'accept' | 'dispose'>
  }
}

export function createHMR(clientId: string) {
  const runtime = new DevRuntime(clientId)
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

  return function applyUpdate(update: Extract<Update, { type: 'Patch' }>) {
    const affected = new Set<string>()
    const callbacks: (() => void)[] = []
    const boundaries = new Map<string, RefreshBoundary>()

    function accept(id: string, importer = id) {
      const handlers = contexts.get(importer)?.callbacks.get(id)
      if (handlers == null) return false
      callbacks.push(() => handlers.forEach((handler) => handler(runtime.loadExports(id))))
      return true
    }

    // Follow importers until an HMR handler or React boundary accepts the change.
    function visit(id: string, ancestors: string[] = []): boolean {
      if (runtime.isExecuted(id) === false) return true
      if (ancestors.includes(id) === true) return false
      if (affected.has(id) === true) return true
      affected.add(id)

      if (accept(id) === true) return true
      const boundary = refreshBoundary(id, runtime.loadExports(id))
      if (boundary != null) {
        boundaries.set(id, boundary)
        return true
      }
      const importers = runtime.getImporters(id)
      return importers.length > 0 && importers.every((importer) =>
        accept(id, importer) || visit(importer, [...ancestors, id]),
      )
    }

    if (update.changedIds.every((id) => visit(id)) === false) return false
    globalThis.eval(update.code)
    if ([...affected].every((id) => runtime.hasFactory(id)) === false) return false
    // Dispose and clear all affected modules before running any of them again.
    for (const id of affected) contexts.get(id)?.disposers.forEach((dispose) => dispose())
    for (const id of affected) runtime.removeModuleCache(id)
    for (const id of affected) runtime.initModule(id)
    // A changed export name or component family requires a full reload.
    for (const [id, previous] of boundaries) {
      const next = refreshBoundary(id, runtime.loadExports(id))
      if (next == null || next.size !== previous.size) return false
      for (const [name, family] of previous) {
        if (next.has(name) === false || next.get(name) !== family) return false
      }
    }
    callbacks.forEach((callback) => callback())
    performReactRefresh()
    return true
  }
}
