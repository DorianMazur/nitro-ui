import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

export type ReactLanesMode = 'inline' | 'untyped' | 'typed'
export const laneFunctions = ['getHighestPriorityLanes', 'lanesToEventPriority'] as const
const root = resolve(import.meta.dirname, '../../..')

export function withoutLaneTypes(source: string): string {
  return source.replaceAll('(lanes: number): number', '(lanes)')
    .replaceAll('pendingSyncLanes: number', 'pendingSyncLanes')
}

function functionPattern(name: string): RegExp {
  return new RegExp(`^([ \\t]*)function ${name}\\(lanes\\) \\{.*?^\\1\\}`, 'ms')
}

export async function laneSource(mode: ReactLanesMode): Promise<string> {
  if (mode === 'inline') return ''
  const typed = await readFile(resolve(root, 'packages/react-nitro-renderer/static/react-lanes.js'), 'utf8')
  const upstream = await readFile(resolve(root, 'packages/react-nitro-renderer/node_modules/react-reconciler/cjs/react-reconciler.production.js'), 'utf8')
  const plain = withoutLaneTypes(typed)
  // Dependency changes must be reviewed instead of silently retaining old algorithms.
  for (const name of laneFunctions) {
    const original = upstream.match(functionPattern(name))?.[0]
    const copy = plain.match(functionPattern(name))?.[0]
    if (!original || !copy || original.replace(/\s+/g, '') !== copy.replace(/\s+/g, '')) {
      throw new Error(`Typed React experiment is stale: ${name} differs from installed react-reconciler`)
    }
  }
  return mode === 'typed' ? typed : plain
}

export function splitReactLanes(code: string): string {
  for (const name of laneFunctions) {
    const pattern = functionPattern(name)
    if (!pattern.test(code)) throw new Error(`Cannot find bundled React function ${name}`)
    code = code.replace(pattern, (_, indent: string) => `${indent}const ${name} = globalThis.__nitroReactLanes.${name};`)
    if (pattern.test(code)) throw new Error(`Multiple bundled React functions named ${name}`)
  }
  return code
}
