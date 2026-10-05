import { expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NitroConfig } from '../src/config/NitroConfig.js'
import { NitroUserConfigSchema } from '../src/config/NitroUserConfig.js'
import { HybridObjectType } from '../src/syntax/types/HybridObjectType.js'
import { SwiftHybridObjectType } from '../src/syntax/swift/types/SwiftHybridObjectType.js'
import { SwiftBorrowedPointerType } from '../src/syntax/swift/types/SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from '../src/syntax/swift/types/SwiftOutPointerType.js'
import { SwiftRetainedPointerType } from '../src/syntax/swift/types/SwiftRetainedPointerType.js'
import { SwiftStringType } from '../src/syntax/swift/types/SwiftStringType.js'
import { wrapSwiftType } from '../src/syntax/swift/wrapSwiftType.js'
import { withSwiftArguments } from '../src/syntax/swift/SwiftArguments.js'
import { SwiftCallbackType } from '../src/syntax/swift/types/SwiftCallbackType.js'
import { CallbackType } from '../src/syntax/types/CallbackType.js'
import { NamedWrappingType } from '../src/syntax/types/NamedWrappingType.js'
import { NumberType } from '../src/syntax/types/NumberType.js'
import { StringType } from '../src/syntax/types/StringType.js'
import { indent } from '../src/utils.js'

const config = new NitroConfig(
  NitroUserConfigSchema.parse({
    cxxNamespace: ['test'],
    ios: { iosModuleName: 'Test' },
    android: { androidNamespace: ['test'], androidCxxLibName: 'Test' },
    autolinking: {},
  })
)
const hybrid = new SwiftHybridObjectType(
  new HybridObjectType('Test', 'swift', [], config)
)

test('retained pointers reject value types', () => {
  expect(() => new SwiftRetainedPointerType(new SwiftStringType())).toThrow(
    'expected a reference type'
  )
})

test('type dispatch preserves the pointee and ownership', () => {
  expect(wrapSwiftType(hybrid.pointer)).toBe(hybrid.pointer)
  expect(hybrid.pointer.pointee).toBe(hybrid)
})

test('lowering callback arguments preserves its C++ value signature', () => {
  const callback = new SwiftCallbackType(
    new CallbackType(new StringType(), [
      new NamedWrappingType('count', new NumberType()),
      new NamedWrappingType('text', new StringType()),
    ])
  )
  expect(callback.getCode('c++')).toBe(
    'Callback<swift::String(double, const swift::String&)>'
  )
  expect(callback.specializationName).toBe(
    'Callback_swift__String_double_swift__String'
  )
  expect(callback.asyncResult.getCode('c++')).toBe('Promise<swift::String>')
  expect(callback.parameters[0]!.type.getParameterCode('c++', 'count')).toBe(
    'double count'
  )
  expect(callback.parameters[1]!.type.getParameterCode('c++', 'text')).toBe(
    'const void* NON_NULL text'
  )
  expect(callback.returnType.returnType.getCode('c++')).toBe('void')
  expect(callback.returnType.getExtraParameters('c++', 'result')).toEqual([
    'void* NON_NULL result',
  ])
})

const swiftc = Bun.which('swiftc')
test.skipIf(swiftc == null)(
  'generated pointers preserve object identity and balance ownership',
  () => {
    const retained = hybrid.pointer
    const borrowed = new SwiftBorrowedPointerType(hybrid)
    const output = new SwiftOutPointerType(hybrid)
    const borrowBody = borrowed.withSwiftArgument(
      'value',
      'pointer',
      'TestObject',
      (pointer) =>
        `
let raw = UnsafeRawPointer(${pointer})
let copy = ${borrowed.toSwift('raw')}
precondition(copy === value)
return copy
`.trim()
    )
    const initializeBody = output.callSwift(
      'TestObject',
      ([pointer]) =>
        `initializeOutput(UnsafeMutableRawPointer(${pointer}), value)`
    )
    const nestedBody = withSwiftArguments(
      [
        { type: borrowed, name: 'first', value: 'value' },
        { type: borrowed, name: 'second', value: 'value' },
      ],
      'TestObject',
      ([first, second]) =>
        output.callSwift('TestObject', ([result]) =>
          `
let firstValue = ${borrowed.toSwift(`UnsafeRawPointer(${first})`)}
let secondValue = ${borrowed.toSwift(`UnsafeRawPointer(${second})`)}
precondition(firstValue === secondValue)
initializeOutput(UnsafeMutableRawPointer(${result}), firstValue)
`.trim()
        )
    )
    const source = `
var liveObjects = 0
var liveWrappers = 0

final class TestObject {
  init() { liveObjects += 1 }
  deinit { liveObjects -= 1 }
  func getCxxWrapper() -> HybridTestSpec_cxx { HybridTestSpec_cxx(self) }
}

final class HybridTestSpec_cxx {
  let value: TestObject
  init(_ value: TestObject) {
    self.value = value
    liveWrappers += 1
  }
  deinit { liveWrappers -= 1 }
  func getHybridTestSpec() -> TestObject { value }
}

func retain(_ value: TestObject) -> UnsafeMutableRawPointer {
  ${indent(retained.returnSwift('value', ''), '  ')}
}
func consume(_ pointer: UnsafeMutableRawPointer) -> TestObject {
  return ${retained.toSwift('pointer')}
}
func borrow(_ value: TestObject) -> TestObject {
  ${indent(borrowBody, '  ')}
}
func initializeOutput(_ pointer: UnsafeMutableRawPointer, _ input: TestObject) {
  ${indent(output.returnSwift('input', 'pointer'), '  ')}
}
func nested(_ value: TestObject) -> TestObject {
  ${indent(nestedBody, '  ')}
}
func initialize(_ value: TestObject) -> TestObject {
  ${indent(initializeBody, '  ')}
}

func checkRetained() {
  var original: TestObject? = TestObject()
  weak var weakOriginal = original
  let pointer = retain(original!)
  original = nil
  precondition(weakOriginal != nil)
  var restored: TestObject? = consume(pointer)
  precondition(restored === weakOriginal)
  restored = nil
  precondition(weakOriginal == nil)
}
func checkStorage(_ roundTrip: (TestObject) -> TestObject) {
  var original: TestObject? = TestObject()
  weak var weakOriginal = original
  var restored: TestObject? = roundTrip(original!)
  precondition(restored === original)
  original = nil
  precondition(weakOriginal != nil)
  restored = nil
  precondition(weakOriginal == nil)
}

for _ in 0..<100 {
  checkRetained()
  checkStorage(borrow)
  checkStorage(initialize)
  checkStorage(nested)
  precondition(liveObjects == 0 && liveWrappers == 0)
}
print("Ownership checks passed")
`.trim()
    const directory = mkdtempSync(join(tmpdir(), 'nitrogen-pointers-'))
    try {
      const path = join(directory, 'main.swift')
      const binary = join(directory, 'pointers')
      writeFileSync(path, source)
      for (const command of [
        [swiftc!, '-O', '-swift-version', '5', path, '-o', binary],
        [binary],
      ]) {
        const result = Bun.spawnSync(command, {
          stdout: 'pipe',
          stderr: 'pipe',
        })
        if (result.exitCode !== 0) {
          throw new Error(
            `
${command[0]} failed:
${result.stdout}
${result.stderr}
`.trim()
          )
        }
      }
    } finally {
      rmSync(directory, { recursive: true, force: true })
    }
  },
  30_000
)
