import * as RefreshRuntime from 'react-refresh/runtime'

export { performReactRefresh } from 'react-refresh/runtime'
export type RefreshBoundary = Map<string, RefreshRuntime.Family | void>

declare global {
  var __reactRefresh: typeof RefreshRuntime
}

// The runtime accepts Hermes's global object; its types assume a browser.
// @ts-expect-error No Window in Hermes.
RefreshRuntime.injectIntoGlobalHook(globalThis)
globalThis.__reactRefresh = RefreshRuntime

export function refreshBoundary(id: string, exports: Record<string, unknown>): RefreshBoundary | undefined {
  const entries = Object.entries(exports).filter(([name]) => name !== '__esModule')
  if (!entries.length || !entries.every(([, value]) => RefreshRuntime.isLikelyComponentType(value))) return
  return new Map(entries.map(([name, value]) => {
    RefreshRuntime.register(value, `${id} export ${name}`)
    return [name, RefreshRuntime.getFamilyByType(value)]
  }))
}
