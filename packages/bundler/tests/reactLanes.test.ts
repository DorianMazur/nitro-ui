import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { shermesPath } from 'react-nitro-hermes'
import { laneSource } from '../src/reactLanes'

test('typed lane functions match the installed reconciler and reach the type checker', async () => {
  // laneSource also checks that the algorithms match the installed dependency.
  const source = await laneSource('typed')
  const directory = await mkdtemp(join(tmpdir(), 'nitro-lanes-test-'))
  try {
    const input = join(directory, 'lanes.js')
    const output = join(directory, 'lanes.c')
    await writeFile(input, source)
    const valid = spawnSync(shermesPath, ['-typed', '-O', '-emit-c', '-o', output, input], { encoding: 'utf8' })
    expect(valid.status).toBe(0)
    // Deliberately incompatible input proves the Flow annotations were not erased.
    await writeFile(input, source.replaceAll('(lanes: number)', '(lanes: string)'))
    const invalid = spawnSync(shermesPath, ['-typed', '-O', '-emit-c', '-o', output, input], { encoding: 'utf8' })
    expect(invalid.status).not.toBe(0)
    expect(invalid.stderr).toContain('error:')
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
})
