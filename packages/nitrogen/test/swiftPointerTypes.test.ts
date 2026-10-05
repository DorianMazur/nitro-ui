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

const swiftc = Bun.which('swiftc')
test.skipIf(swiftc == null)(
  'generated pointers preserve object identity and balance ownership',
  () => {
    const retained = hybrid.pointer
    const borrowed = new SwiftBorrowedPointerType(hybrid)
    const output = new SwiftOutPointerType(hybrid)
    const borrowBody = borrowed.withPointer(
      'value',
      'pointer',
      'TestObject',
      `
let raw = UnsafeRawPointer(pointer)
let copy = ${borrowed.toSwift('raw')}
precondition(copy === value)
return copy
`.trim()
    )
    const initializeBody = output.withStorage(
      'result',
      'TestObject',
      (pointer) =>
        output.initialize(
          `UnsafeMutableRawPointer(${pointer})`,
          hybrid.fromSwift('value'),
          'swift'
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
  return ${retained.fromSwift('value')}
}
func consume(_ pointer: UnsafeMutableRawPointer) -> TestObject {
  return ${retained.toSwift('pointer')}
}
func borrow(_ value: TestObject) -> TestObject {
  return ${indent(borrowBody, '  ')}
}
func initialize(_ value: TestObject) -> TestObject {
  return ${indent(initializeBody, '  ')}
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
