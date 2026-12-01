import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** The build an environment is loaded for. Debug builds use `development`, Release builds `production`. */
export type EnvMode = 'development' | 'production'

/** Only keys with this prefix reach the app. Everything the app ships, JavaScript or native, can be extracted from it. */
export const publicEnvPrefix = 'NITRO_PUBLIC_'

const keyPattern = /^[A-Za-z_][A-Za-z0-9_]*$/

/**
 * Loads the app's public environment. By default it reads `.env`, `.env.local`, `.env.<mode>` and `.env.<mode>.local` in
 * `root`, with later files taking precedence. An `envFile` replaces those defaults with that one file, for every mode.
 * Variables already in the process environment fill in keys no file sets, so CI can pass values without writing a file.
 * They do not override files, because Bun loads `.env` files from the working directory into the process environment
 * for whichever mode it guesses, which would hide the mode-specific files.
 */
export function loadPublicEnv(root: string | undefined, mode: EnvMode, envFile?: string): Map<string, string> {
  const env = readEnvFiles(root, mode, envFile)
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined || env.has(key) || key.startsWith(publicEnvPrefix) === false) continue
    // Keys become identifiers in generated code and build settings, so a name with other characters could inject
    // into them. Files are checked while parsing; the process environment accepts almost any name.
    if (keyPattern.test(key)) env.set(key, value)
    else console.warn(`Ignoring environment variable ${JSON.stringify(key)}: names may only contain letters, digits and _.`)
  }
  const publicEnv = new Map<string, string>()
  for (const [key, value] of env) {
    if (key.startsWith(publicEnvPrefix)) publicEnv.set(key, value)
  }
  return publicEnv
}

/** Reads every key from the `.env` files {@linkcode loadPublicEnv} uses, without the process environment. */
export function readEnvFiles(root: string | undefined, mode: EnvMode, envFile?: string): Map<string, string> {
  let paths: string[]
  if (envFile !== undefined) {
    if (existsSync(envFile) === false) throw new Error(`The env file ${envFile} does not exist.`)
    paths = [envFile]
  } else if (root !== undefined) {
    const names = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`]
    paths = names.map((name) => join(root, name)).filter((path) => existsSync(path))
  } else {
    paths = []
  }
  const env = new Map<string, string>()
  for (const path of paths) {
    const contents = readFileSync(path, 'utf8')
    for (const [key, value] of parseEnv(contents, path)) env.set(key, value)
  }
  return env
}

/** Finds the app root, the nearest directory above `entry` with an `app.json`. */
export function findAppRoot(entry: string): string | undefined {
  let directory = dirname(entry)
  while (true) {
    if (existsSync(join(directory, 'app.json'))) return directory
    const parent = dirname(directory)
    if (parent === directory) return undefined
    directory = parent
  }
}

/** Compile-time replacements for `process.env.<KEY>` reads in the app's JavaScript. */
export function envDefines(entry: string, mode: EnvMode, envFile?: string): Record<string, string> {
  const root = findAppRoot(entry)
  if (root === undefined && envFile === undefined) return {}
  const defines: Record<string, string> = {}
  for (const [key, value] of loadPublicEnv(root, mode, envFile)) defines[`process.env.${key}`] = JSON.stringify(value)
  return defines
}

/**
 * Parses `KEY=value` lines. Supports `export` prefixes, `#` comments, single quotes taken literally and double quotes
 * with `\n`, `\r`, `\t`, `\"` and `\\` escapes. Values are not expanded.
 */
export function parseEnv(contents: string, path: string): Map<string, string> {
  const env = new Map<string, string>()
  for (const [index, rawLine] of contents.split(/\r?\n/).entries()) {
    const line = rawLine.trim()
    if (line === '' || line.startsWith('#')) continue
    const assignment = line.startsWith('export ') ? line.slice('export '.length) : line
    const separator = assignment.indexOf('=')
    const key = assignment.slice(0, separator).trim()
    if (separator === -1 || keyPattern.test(key) === false) throw new Error(`${path}:${index + 1}: expected KEY=value`)
    env.set(key, parseValue(assignment.slice(separator + 1).trim(), `${path}:${index + 1}`))
  }
  return env
}

function parseValue(raw: string, location: string): string {
  const quote = raw[0]
  if (quote === "'" || quote === '"') {
    let value = ''
    let escaped = false
    for (const [index, character] of [...raw].entries()) {
      if (index === 0) continue
      if (quote === '"' && escaped) {
        const escapes: Record<string, string> = { n: '\n', r: '\r', t: '\t' }
        value += escapes[character] ?? character
        escaped = false
      } else if (quote === '"' && character === '\\') {
        escaped = true
      } else if (character === quote) {
        const rest = raw.slice(index + 1).trim()
        if (rest !== '' && rest.startsWith('#') === false) throw new Error(`${location}: unexpected text after the closing quote`)
        return value
      } else {
        value += character
      }
    }
    throw new Error(`${location}: missing closing quote`)
  }
  const comment = raw.search(/\s#/)
  return comment === -1 ? raw : raw.slice(0, comment).trimEnd()
}
