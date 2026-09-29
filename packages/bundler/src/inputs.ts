import { existsSync } from 'node:fs'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { bundleApp } from './bundle'

const [entry, list] = process.argv.slice(2)
if (entry == null || list == null) throw new Error('Expected an app entry and an Xcode input file list.')

const root = resolve(import.meta.dir, '../../..')
const app = dirname(dirname(resolve(entry)))
const temporary = await mkdtemp(join(tmpdir(), 'react-nitro-inputs-'))

try {
  const { output } = await bundleApp(entry, join(temporary, 'main.js'))
  const files = new Set<string>([
    'bun.lock',
    'package.json',
    'packages/bundler/package.json',
    'packages/bundler/src/build.ts',
    'packages/bundler/src/bundle.ts',
  ])

  for (const chunk of output) {
    if (chunk.type !== 'chunk') continue
    for (const id of chunk.moduleIds) {
      if (id.startsWith(root + sep) === false) continue
      files.add(relative(root, id))
      for (let directory = dirname(id); directory.startsWith(root); directory = dirname(directory)) {
        const manifest = join(directory, 'package.json')
        if (existsSync(manifest)) files.add(relative(root, manifest))
        if (directory === root) break
      }
    }
  }

  const lines = [...files].sort().map((file) => {
    const path = relative(app, resolve(root, file))
    return `$(SRCROOT)/${path}`
  })
  await writeFile(resolve(list), lines.join('\n') + '\n')
} finally {
  await rm(temporary, { recursive: true, force: true })
}
