import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { extname, relative, resolve } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { originalPositionFor, sourceContentFor, TraceMap, type SourceMapInput } from '@jridgewell/trace-mapping'
import { createHighlighter } from 'shiki'

const highlighter = createHighlighter({
  langs: ['javascript', 'jsx', 'typescript', 'tsx'],
  themes: ['catppuccin-latte', 'catppuccin-mocha'],
})

export class SourceMaps {
  private maps = new Map<string, TraceMap>()

  private editorLocations = new Map<string, string>()

  constructor(private root: string) {}

  editorFile(id: string) {
    return this.editorLocations.get(id)
  }

  add(code: string, map: SourceMapInput) {
    return `${code}\n//# sourceURL=${this.register(map)}`
  }

  private register(map: SourceMapInput) {
    // Keep each version addressable while old functions can still appear in stacks.
    const url = `nitro:///${randomUUID()}.js`
    this.maps.set(url, new TraceMap(map))
    return url
  }

  async buildError(error: Error & { errors?: { message: string; loc?: { file: string; line: number; column: number } }[] }) {
    const diagnostic = error.errors?.find((error) => error.loc != null)
    if (diagnostic?.loc == null) return stripVTControlCharacters(error.message)
    const { file, line, column } = diagnostic.loc
    const message = stripVTControlCharacters(diagnostic.message)
    const source = await readFile(file, 'utf8').catch(() => undefined)
    if (source == null) return message
    const url = this.register({
      version: 3, names: [], sources: [file], sourcesContent: [source],
      mappings: [[[0, 0, line - 1, column]]],
    })
    return `${message.split('\n')[0]}\n    at compile (${url}:1:1)`
  }

  async symbolicate(message: string) {
    const locations: { file: string; code: string; line: number; column: number; editorLocation: string }[] = []
    const mapped = message.replace(/(nitro:\/\/\/[^\s)]+\.js):(\d+):(\d+)/g, (frame, url, line, column) => {
      const map = this.maps.get(url)
      if (map == null || Number(line) < 1 || Number(column) < 1) return frame
      const original = originalPositionFor(map, { line: Number(line), column: Number(column) - 1 })
      if (original.source == null) return frame
      const file = relative(this.root, resolve(original.source))
      const code = sourceContentFor(map, original.source)
      const editorFile = `${resolve(original.source)}:${original.line}:${original.column + 1}`
      const editorLocation = createHash('sha256').update(editorFile).digest('hex')
      this.editorLocations.set(editorLocation, editorFile)
      if (code != null) locations.push({ file, code, line: original.line, column: original.column + 1, editorLocation })
      return `${file}:${original.line}:${original.column + 1}`
    })
    const frames = mapped.split('\n').flatMap((line) => {
      const match = /^\s*at (?:(.*?) \()?(.+?):(\d+):(\d+)\)?$/.exec(line)
      if (match == null) return []
      const [, name, file, row, column] = match
      const location = locations.find((location) => location.file === file && location.line === Number(row) && location.column === Number(column))
      const internal = location == null || file!.startsWith('../') || file!.includes('node_modules/')
      return [{
        name: name ?? '(anonymous)',
        file: file!.includes('/Containers/') ? file!.split('/').pop()! : file!.replace(/^.*node_modules\//, ''),
        line: Number(row), column: Number(column), internal,
        editorLocation: location?.editorLocation ?? null,
      }]
    })
    const location = locations.find(({ file }) => file.startsWith('../') === false && file.includes('node_modules/') === false)
      ?? locations[0]
    if (location == null) return { message: mapped, frames, source: null }

    const languages: Record<string, string> = { '.js': 'javascript', '.jsx': 'jsx', '.ts': 'typescript', '.tsx': 'tsx' }
    // Tokenize the whole file so multiline comments and strings keep their context.
    const syntax = await highlighter
    const lightColor = syntax.getTheme('catppuccin-latte').fg
    const darkColor = syntax.getTheme('catppuccin-mocha').fg
    const tokens = syntax.codeToTokensWithThemes(location.code, {
      lang: languages[extname(location.file)] ?? 'text',
      themes: { light: 'catppuccin-latte', dark: 'catppuccin-mocha' },
    })
    const firstLine = Math.max(1, location.line - 2)
    const end = location.line + 2
    const excerpt = tokens.slice(firstLine - 1, end)
    const text = excerpt.map((line) => line.map((token) => token.content).join(''))
    const indents = text.filter((line) => line.trim() !== '').map((line) => /^\s*/.exec(line)![0].length)
    const indent = indents.length === 0 ? 0 : Math.min(...indents)
    const lines = excerpt.map((line) => {
      let remaining = indent
      return line.map((token) => {
        const trim = Math.min(remaining, token.content.length)
        remaining -= trim
        return {
          text: token.content.slice(trim),
          light: Number.parseInt((token.variants.light?.color ?? lightColor).slice(1), 16),
          dark: Number.parseInt((token.variants.dark?.color ?? darkColor).slice(1), 16),
        }
      }).filter((token) => token.text !== '')
    })
    return {
      message: mapped,
      frames,
      source: {
        fileName: location.file,
        line: location.line,
        column: location.column,
        firstLine,
        editorLocation: location.editorLocation,
        code: lines.map((line) => line.map((token) => token.text).join('')).join('\n'),
        tokens: lines,
      },
    }
  }
}
