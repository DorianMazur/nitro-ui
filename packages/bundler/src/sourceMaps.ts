import { createHash, randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { SourceMap, type SourceMapPayload } from 'node:module'
import { extname, relative, resolve } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { createHighlighter } from 'shiki'

type RawMap = Omit<SourceMapPayload, 'file' | 'sourceRoot'> & Partial<Pick<SourceMapPayload, 'file' | 'sourceRoot'>>
type Location = { file: string; code?: string; line: number; column: number }

const base64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

// Bun skips one-field, sourceless segments when finding an entry.
function isUnmapped(mappings: string, line: number, column: number) {
  let start = 0
  for (let i = 0; i < line; i++) {
    const end = mappings.indexOf(';', start)
    if (end === -1) return true
    start = end + 1
  }
  const end = mappings.indexOf(';', start)
  const segments = mappings.slice(start, end === -1 ? undefined : end).split(',')
  let generatedColumn = 0
  let mapped = false
  let exact = false

  for (const segment of segments) {
    if (segment === '') continue
    let value = 0
    let shift = 0
    let index = 0
    let digit: number
    do {
      digit = base64.indexOf(segment[index++]!)
      value += (digit & 31) * 2 ** shift
      shift += 5
    } while (digit >= 32)
    generatedColumn += value % 2 === 0 ? value / 2 : -(value - 1) / 2
    if (generatedColumn > column || (exact === true && generatedColumn === column)) break
    mapped = index < segment.length
    exact = generatedColumn === column
  }
  return mapped === false
}

// Highlighting from the file start takes hundreds of milliseconds in React's large files. Start
// at the closest outermost declaration instead: comments, strings, and JSX cannot span it. React
// wraps its files in a function, so the outermost level is the smallest declaration indentation.
const declaration = /^(\s*)(export |import |async function |function |class |const |let |var )/

function highlightStart(lines: string[], firstLine: number) {
  const indents = lines.flatMap((line) => declaration.exec(line)?.[1]!.length ?? [])
  const outermost = Math.min(...indents)
  for (let index = firstLine - 1; index > 0; index--) {
    if (declaration.exec(lines[index]!)?.[1]!.length === outermost) return index
  }
  return 0
}

const highlighter = createHighlighter({
  langs: ['javascript', 'jsx', 'typescript', 'tsx'],
  themes: ['catppuccin-latte', 'catppuccin-mocha'],
})
// Shiki compiles grammar rules when they first match, so warm them with typical code.
const sample = `// comment
/* block */
import { value, type Props } from 'module'
export function View<T extends object>(props: { value: T }): JSX.Element {
  const text = \`\${props.value}\`; const pattern = /a+b/g; let count = 1_000n
  if (count > 0 && text !== "x") return <Text style={{ flex: 1 }}>{'hi'}</Text>
  class Model implements Props { private x = 1; async load() { await Promise.resolve([1, 2]) } }
  return null as unknown as JSX.Element
}
`
void highlighter.then((syntax) => {
  for (const lang of ['javascript', 'jsx', 'typescript', 'tsx']) {
    syntax.codeToTokensWithThemes(sample, { lang, themes: { light: 'catppuccin-latte', dark: 'catppuccin-mocha' } })
  }
})

export class SourceMaps {
  private maps = new Map<string, SourceMap | Location>()

  private editorLocations = new Map<string, string>()

  constructor(private root: string) {}

  editorFile(id: string) {
    return this.editorLocations.get(id)
  }

  add(code: string, map: RawMap | string) {
    const data: RawMap = typeof map === 'string' ? JSON.parse(map) : map
    const sourceMap = new SourceMap({ ...data, file: data.file ?? '', sourceRoot: data.sourceRoot ?? '' })
    return `${code}\n//# sourceURL=${this.register(sourceMap)}`
  }

  private register(map: SourceMap | Location) {
    // Keep each version addressable while old functions can still appear in stacks.
    const url = `nitro:///${randomUUID()}.js`
    this.maps.set(url, map)
    return url
  }

  private original(url: string, line: number, column: number): Location | undefined {
    const map = this.maps.get(url)
    if (map == null) return
    if (!(map instanceof SourceMap)) return map
    const position = map.findEntry(line - 1, column - 1)
    if (!('originalSource' in position) || isUnmapped(map.payload.mappings, line - 1, column - 1)) return
    return {
      file: resolve(map.payload.sourceRoot, position.originalSource),
      code: map.payload.sourcesContent[map.payload.sources.indexOf(position.originalSource)],
      line: position.originalLine + 1,
      column: position.originalColumn + 1,
    }
  }

  async buildError(error: Error & { errors?: { message: string; loc?: { file: string; line: number; column: number } }[] }) {
    const diagnostic = error.errors?.find((error) => error.loc != null)
    if (diagnostic?.loc == null) return stripVTControlCharacters(error.message)
    const { file, line, column } = diagnostic.loc
    const message = stripVTControlCharacters(diagnostic.message)
    const source = await readFile(file, 'utf8').catch(() => undefined)
    if (source == null) return message
    const url = this.register({ file: resolve(file), code: source, line, column: column + 1 })
    return `${message.split('\n')[0]}\n    at compile (${url}:1:1)`
  }

  async symbolicate(message: string) {
    const locations: { file: string; code: string; line: number; column: number; editorLocation: string }[] = []
    const mapped = message.replace(/(nitro:\/\/\/[^\s)]+\.js):(\d+):(\d+)/g, (frame, url, line, column) => {
      if (Number(line) < 1 || Number(column) < 1) return frame
      const original = this.original(url, Number(line), Number(column))
      if (original == null) return frame
      const file = relative(this.root, original.file)
      const editorFile = `${original.file}:${original.line}:${original.column}`
      const editorLocation = createHash('sha256').update(editorFile).digest('hex')
      this.editorLocations.set(editorLocation, editorFile)
      if (original.code != null) locations.push({ file, code: original.code, line: original.line, column: original.column, editorLocation })
      return `${file}:${original.line}:${original.column}`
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
    const firstLine = Math.max(1, location.line - 2)
    const end = location.line + 2
    // Lines after the excerpt cannot change its highlighting.
    const sourceLines = location.code.split('\n')
    const start = highlightStart(sourceLines, firstLine)
    const syntax = await highlighter
    const lightColor = syntax.getTheme('catppuccin-latte').fg
    const darkColor = syntax.getTheme('catppuccin-mocha').fg
    const tokens = syntax.codeToTokensWithThemes(sourceLines.slice(start, end).join('\n'), {
      lang: languages[extname(location.file)] ?? 'text',
      themes: { light: 'catppuccin-latte', dark: 'catppuccin-mocha' },
    })
    const excerpt = tokens.slice(firstLine - 1 - start, end - start)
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
