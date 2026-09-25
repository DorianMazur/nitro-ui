import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createCppUnion } from '../src/syntax/c++/CppUnion.js'

const testDirectory = join(dirname(fileURLToPath(import.meta.url)), 'string-enums')
const generatedDirectory = join(testDirectory, '.build', 'generated')
mkdirSync(generatedDirectory, { recursive: true })
writeFileSync(
  join(generatedDirectory, 'nitro.json'),
  JSON.stringify({
    cxxNamespace: ['tests'],
    ios: { iosModuleName: 'StringEnumTests' },
    android: { androidNamespace: ['tests'], androidCxxLibName: 'StringEnumTests' },
    autolinking: {},
  })
)
process.chdir(generatedDirectory)

function generate(name: string, values: Record<string, string>) {
  const members = Object.entries(values).map(([name, stringValue], value) => ({
    name,
    stringValue,
    value,
  }))
  const file = createCppUnion(name, members)
  writeFileSync(join(generatedDirectory, file.name), file.content)
}

generate('StringEnumFixture', {
  EMPTY: '',
  PREFIX: 'a',
  ASCII: 'default',
  LONG: 'a-string-long-enough-to-exceed-small-string-storage',
  BMP: 'café',
  ASTRAL: 'hello😀',
  MIXED: 'aé😀z',
  NUL: 'a\0b',
  ESCAPED: '"\\\n\t',
  HIGH_SURROGATE: '\ud800',
  LOW_SURROGATE: '\udc00',
  HEX_AFTER_ESCAPE: '\ud800abc',
})
generate('BenchmarkEnum', {
  SHORT: 'default',
  MEDIUM: 'user-interactive',
  LONG: 'a-string-long-enough-to-exceed-small-string-storage',
  UNICODE: 'café',
})

const result = spawnSync(
  'swift',
  [
    'run',
    '--package-path',
    testDirectory,
    '-c',
    'release',
    'StringEnumTests',
    ...process.argv.slice(2),
  ],
  { stdio: 'inherit' }
)
if (result.error != null) throw result.error
process.exit(result.status ?? 1)
