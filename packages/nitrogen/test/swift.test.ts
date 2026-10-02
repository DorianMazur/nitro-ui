import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const fixture = resolve(import.meta.dir, 'fixtures/swift')
let output: string
let generated: Map<string, string>

beforeAll(async () => {
  output = await mkdtemp(join(tmpdir(), 'nitrogen-swift-'))
  const result = Bun.spawnSync(
    [
      process.execPath,
      resolve(import.meta.dir, '../src/index.ts'),
      '--out',
      output,
    ],
    {
      cwd: fixture,
    }
  )
  expect(
    result.exitCode,
    result.stderr.toString() + result.stdout.toString()
  ).toBe(0)
  generated = new Map()
  for (const file of await readdir(output, { recursive: true })) {
    if (/\.(swift|hpp|cpp)$/.test(file))
      generated.set(file, await readFile(join(output, file), 'utf8'))
  }
})
afterAll(async () => {
  if (output) await rm(output, { recursive: true, force: true })
})

function file(name: string): string {
  const entry = [...generated].find(([path]) => path.endsWith('/' + name))
  expect(entry, `Missing generated file ${name}`).toBeDefined()
  return entry![1]
}

test('JS registrations select Swift signatures while C++ overrides fail explicitly', () => {
  const header = file('HybridInteropSpecSwift.hpp')
  const source = file('HybridInteropSpecSwift.cpp')
  expect(header).toContain(
    'std::string echo(const std::string& value) override;'
  )
  expect(header).toContain(
    'swift::String echo_Swift(const swift::String& value);'
  )
  expect(header).toContain('swift::Array<swift::String> echoArray_Swift')
  expect(header).toContain('swift::Optional<swift::String> echoOptional_Swift')
  expect(source).toContain(
    'registerHybridMethod("echo", &HybridInteropSpecSwift::echo_Swift)'
  )
  expect(source).toContain(
    'registerHybridGetter("title", &HybridInteropSpecSwift::getTitle_Swift)'
  )
  expect(source).toContain(
    'registerHybridSetter("title", &HybridInteropSpecSwift::setTitle_Swift)'
  )
  expect(source).toContain(
    'direct C++ to Swift conversion is not yet implemented'
  )
  expect(source).toContain('withSwiftResult<swift::String>')
})

test('Swift values keep native storage and throwing results have scoped ownership', () => {
  const swift = file('HybridInteropSpec_cxx.swift')
  expect(swift).toContain('value: String')
  expect(swift).toContain('values: [String]')
  expect(swift).toContain('initialize(to: value)')
  expect(swift).toContain('return error.toCpp()')
  expect(swift).not.toContain('Result_')
  expect(file('HybridInteropSpec.swift')).toContain('echoJSON(value: AnyJSON)')
  expect(file('Payload.swift')).toContain('public var name: String')
  const converters = file('InteropTest-Swift-JSIConverters.cpp')
  expect(converters).toContain(
    'SwiftDictionaryJSIConverter<InteropTest::Record_swift__String_double, swift::String, double>'
  )
  expect(converters).toContain('JSIConverter<swift::String>::fromJSI')
})

test('Promise and Callback keep C++ specializations with pointer-only entry points', () => {
  const header = file('InteropTest-Swift-Cxx-Bridge.hpp')
  expect(header).toContain(
    'using Promise_swift__String = Promise<swift::String>;'
  )
  expect(header).toContain(
    'using Callback_swift__String_swift__String = Callback<swift::String(const swift::String&)>;'
  )
  expect(header).toContain('const void* NULLABLE arg0, void* NULLABLE result')
  const source = file('InteropTest-Swift-Cxx-Bridge.cpp')
  expect(
    source.match(
      /Callback_swift__String_swift__String create_Callback_swift__String_swift__String\(/g
    )
  ).toHaveLength(1)
  expect(file('Promise_swift__String.swift')).toContain(
    'withUnsafePointer(to: result)'
  )
  expect(file('Callback_swift__String_swift__String.swift')).toContain(
    'result.baseAddress!.move()'
  )
  expect(file('Callback_swift__String_swift__String.swift')).toContain(
    'initialize(to: value)'
  )
})

test('unfinished types generate distinct, explicit failure paths', () => {
  const swift = file('HybridInteropSpec_cxx.swift')
  expect(swift).toContain('This type is not yet supported by Swift interop')
  expect(swift).not.toContain('input: fatalError(')
  const header = file('InteropTest-Swift-Cxx-Bridge.hpp')
  const tags = [
    ...header.matchAll(
      /using Unsupported_[^\n]+UnsupportedSwiftType<(\d+)ULL>/g
    ),
  ].map((m) => m[1])
  expect(new Set(tags).size).toBeGreaterThanOrEqual(3)
  const arrayPromise = [...generated.values()].find((content) =>
    content.includes('public typealias T = [String]')
  )
  expect(arrayPromise).toContain(
    'This promise result is not yet supported by Swift interop'
  )
  expect(file('UnfinishedPayload.swift')).toContain(
    'fatalError("This struct is not yet supported by Swift interop")'
  )
  for (const content of generated.values()) {
    expect(content).not.toContain('SwiftCxxBridgedType')
    expect(content).not.toContain('SwiftCxxTypeHelper')
  }
})
