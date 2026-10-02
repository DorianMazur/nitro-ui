import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { wrapSwiftType } from '../src/syntax/swift/wrapSwiftType.js'
import { ArrayType } from '../src/syntax/types/ArrayType.js'
import { CallbackType } from '../src/syntax/types/CallbackType.js'
import { NamedWrappingType } from '../src/syntax/types/NamedWrappingType.js'
import { NumberType } from '../src/syntax/types/NumberType.js'
import { PromiseType } from '../src/syntax/types/PromiseType.js'
import { StringType } from '../src/syntax/types/StringType.js'
import { TupleType } from '../src/syntax/types/TupleType.js'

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
  expect(source).toContain('std::rethrow_exception(__result.error());')
  expect(source).toContain('return std::move(__result.value());')
})

test('Swift values keep native storage and throwing results have scoped ownership', () => {
  const swift = file('HybridInteropSpec_cxx.swift')
  expect(swift).toContain('value: String')
  expect(swift).toContain('values: [String]')
  expect(swift).not.toContain('inout std.exception_ptr')
  expect(swift).not.toContain('-> std.exception_ptr')
  expect(swift).toContain('return bridge.Result_void.withError(error.toCpp())')
  expect(swift).toContain(
    'func echo(value: String, __outResult: UnsafeMutableRawPointer) -> bridge.Result_void'
  )
  expect(swift).toContain(
    'func echoJSON(value: UnsafeRawPointer, __outResult: UnsafeMutableRawPointer) -> bridge.Result_void'
  )
  expect(swift).toContain(
    'func voidCallback(value: margelo.nitro.interoptest.bridge.swift.Callback_void) -> bridge.Result_void'
  )
  expect(swift).toContain('return bridge.Result_void.withValue()')
  expect(file('HybridInteropSpecSwift.cpp')).toContain(
    'withSwiftResult<swift::String>'
  )
  expect(file('HybridInteropSpecSwift.cpp')).toContain(
    'withSwiftResult<NitroModulesAppleSwift::AnyJSON>'
  )
  expect(swift).toContain('Result_Promise_swift__String_.withValue')
  expect(file('HybridInteropSpec.swift')).toContain('echoJSON(value: AnyJSON)')
  expect(file('Payload.swift')).toContain('public var name: String')
  const converters = file('JSIConverter+Record_swift__String_double.cpp')
  expect(converters).toContain(
    'SwiftDictionaryJSIConverter<InteropTest::Record_swift__String_double, swift::String, double>'
  )
  expect(file('JSIConverter+Payload.cpp')).toContain(
    'JSIConverter<swift::String>::fromJSI'
  )
  expect(file('HybridInteropSpec.swift')).toContain('echoNull(value: NullType)')
  expect(file('HybridInteropSpec_cxx.swift')).toContain('value: NullType')
  expect(file('Record_swift__String_double.swift')).toContain(
    'next(key: inout String, value: inout Double) -> Bool'
  )
})

test('Swift structs expose a uniform C++ bridge as SPI', () => {
  const native = file('NativeFields.swift')
  const nativeConverter = file('JSIConverter+NativeFields.cpp')
  expect(native.match(/public init\(/g)).toHaveLength(1)
  expect(native).not.toContain('fromInterop')
  expect(native).not.toContain('public func get_')
  expect(native).toContain('@_spi(NitroCxx)\n  public static func init_cxx(')
  expect(nativeConverter).toContain('InteropTest::NativeFields::init_cxx(')
  for (const getter of ['getX', 'getLabel', 'getTags', 'getStatus', 'getURL']) {
    expect(native).toContain(`@_spi(NitroCxx)\n  public func ${getter}_cxx()`)
    expect(nativeConverter).toContain(`value.${getter}_cxx()`)
  }

  const payload = file('Payload.swift')
  const payloadConverter = file('JSIConverter+Payload.cpp')
  expect(payload.match(/public init\(/g)).toHaveLength(1)
  expect(payload).not.toContain('fromInterop')
  expect(payload).toContain('metadata: metadata.dictionary')
  expect(payload).toContain('return self.onChange.toCpp()')
  expect(payloadConverter).toContain('InteropTest::Payload::init_cxx(')
  for (const getter of ['getName', 'getTags', 'getMetadata', 'getOnChange']) {
    expect(payload).toContain(`@_spi(NitroCxx)\n  public func ${getter}_cxx()`)
    expect(payloadConverter).toContain(`value.${getter}_cxx()`)
  }
})

test('importable signatures call C++ directly without generated adapters', () => {
  for (const name of [
    'Promise_void',
    'Promise_double',
    'Promise_ArrayBuffer',
  ]) {
    const swift = file(`${name}.swift`)
    expect(swift).toContain(`${name}.__pending()`)
    expect(swift).toContain('reject(consuming: error.toCpp())')
    expect(swift).toContain('addOnRejectedListener(.init')
    expect(
      [...generated.keys()].some((path) => path.endsWith(`/${name}.cpp`))
    ).toBe(false)
  }
  for (const name of [
    'Callback_void',
    'Callback_double_double',
    'Callback_ArrayBuffer_ArrayBuffer',
    'Callback_void_Callback_void___',
  ]) {
    const swift = file(`${name}.swift`)
    expect(swift).toContain('__callSync(')
    expect(swift).toContain('__callAsync(')
    expect(swift).toContain('__callAndForget(')
    expect(swift).toContain('Self.make(.init')
    expect(
      [...generated.keys()].some((path) => path.endsWith(`/${name}.cpp`))
    ).toBe(false)
  }
  for (const content of generated.values()) {
    expect(content).not.toMatch(
      /create_Promise_|reject_Promise_|listenError_Promise_/
    )
  }
})

test('hybrid object results transfer a retained pointer and consume it once', () => {
  const swift = file('HybridInteropSpec_cxx.swift')
  const source = file('HybridInteropSpecSwift.cpp')
  const converter = file('JSIConverter+HybridInteropSpec_cxx.cpp')
  expect(swift).toContain(
    'public static func getCxxPart(_ value: borrowing HybridInteropSpec_cxx)'
  )
  expect(converter).toContain(
    'auto hybridSpec = InteropTest::HybridInteropSpec_cxx::getCxxPart(value);'
  )
  expect(converter).not.toContain('wrapper = value')
  expect(converter).not.toContain('copy = value')
  expect(swift).toContain(
    'func echoObject(value: HybridInteropSpec_cxx) -> bridge.Result_void_'
  )
  expect(swift).toContain(
    'return bridge.Result_void_.withValue(value.getCxxWrapper().toUnsafe())'
  )
  expect(swift).toContain('return bridge.Result_void_.withError(error.toCpp())')
  expect(swift).toContain('Unmanaged.passRetained(self).toOpaque()')
  expect(swift).toContain('.fromOpaque(pointer).takeRetainedValue()')
  expect(source).toContain(
    'return InteropTest::HybridInteropSpec_cxx::fromUnsafe(__result.value());'
  )
  expect(source).not.toContain('withSwiftResult<InteropTest::HybridInteropSpec_cxx>')
  expect(file('HybridInteropSpec_cxxResults.hpp')).toContain(
    'using Result_void_ = Result<void*>;'
  )
  expect(swift).toContain(
    'func objectFromJSON(value: UnsafeRawPointer) -> bridge.Result_void_'
  )
  expect(source).toContain('std::optional<Result<void*>> __result;')
  expect(source).toContain(
    'return InteropTest::HybridInteropSpec_cxx::fromUnsafe(__result->value());'
  )
})

test('Swift-native payloads use non-null adapters and original Promise methods', () => {
  expect(file('Promise_swift__String.hpp')).toContain(
    'extern template Promise<swift::String> Promise<swift::String>::pending();'
  )
  expect(file('Promise_swift__String.swift')).toContain(
    'Promise_swift__String.__pending()'
  )
  const name = 'Callback_swift__String_swift__String'
  expect(file(`${name}.hpp`)).toContain(
    'const void* NON_NULL arg0, void* NON_NULL result'
  )
  expect(
    file(`${name}.cpp`).match(/create_Callback_swift__String_swift__String\(/g)
  ).toHaveLength(1)
  expect(file(`${name}.swift`)).toContain('result.baseAddress!.move()')
})

test('types own native enums and variant converters without tagged placeholders', () => {
  expect(file('Status.swift')).toContain('public enum Status: Int32, Sendable')
  expect(file('Status.swift')).not.toContain('Enum_Status')
  expect(file('JSIConverter+Status.cpp')).toContain(
    'JSIConverter<InteropTest::Status>'
  )
  expect(file('JSIConverter+Variant_String_Double.cpp')).toContain(
    'Variant JSI conversion is not yet implemented'
  )
  expect(file('HybridInteropSpec_cxx.swift')).toContain('// Properties')
  expect(file('HybridInteropSpec_cxx.swift')).toContain('// Methods')
  for (const content of generated.values()) {
    expect(content).not.toMatch(
      /UnsupportedSwiftType|SwiftNull|SwiftCxxBridgedType|SwiftCxxTypeHelper/
    )
    expect(content).not.toMatch(
      /SwiftInterop\.hpp|swift::_impl|ValueWitnessTable/
    )
  }
})

test('SwiftType metadata preserves concrete Nitrogen types', () => {
  const string = wrapSwiftType(new StringType())
  expect(string).toBeInstanceOf(StringType)
  expect(string.canImportFromCpp).toBe(false)
  expect(string.needsSwiftConversion).toBe(false)
  const number = wrapSwiftType(new NumberType())
  expect(number.canImportFromCpp).toBe(true)
  expect(number.fromSwift('value')).toBe('value')
  const array = wrapSwiftType(new ArrayType(new StringType()))
  expect(array).toBeInstanceOf(ArrayType)
  expect(array.fromSwift('value')).toBe('value')
  const promise = wrapSwiftType(new PromiseType(new NumberType()))
  expect(promise).toBeInstanceOf(PromiseType)
  const callback = wrapSwiftType(
    new CallbackType(new NumberType(), [
      new NamedWrappingType('value', new NumberType()),
    ])
  )
  expect(callback).toBeInstanceOf(CallbackType)
  expect(() =>
    wrapSwiftType(new TupleType([new StringType(), new NumberType()]))
  ).toThrow('Swift interop for tuple is not yet implemented')
})
