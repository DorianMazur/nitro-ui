import { afterAll, expect, test } from 'bun:test'
import { NitroConfig } from '../src/config/NitroConfig.js'
import { NitroUserConfigSchema } from '../src/config/NitroUserConfig.js'
import type { HybridObjectSpec } from '../src/syntax/HybridObjectSpec.js'
import { Method } from '../src/syntax/Method.js'
import { Parameter } from '../src/syntax/Parameter.js'
import { Property } from '../src/syntax/Property.js'
import { createSwiftHybridMethod } from '../src/syntax/swift/SwiftHybridMethod.js'
import { wrapSwiftType } from '../src/syntax/swift/wrapSwiftType.js'
import { SwiftInlineCallbackType } from '../src/syntax/swift/types/SwiftInlineCallbackType.js'
import { ArrayType } from '../src/syntax/types/ArrayType.js'
import { CallbackType } from '../src/syntax/types/CallbackType.js'
import { NamedWrappingType } from '../src/syntax/types/NamedWrappingType.js'
import { NumberType } from '../src/syntax/types/NumberType.js'
import { OptionalType } from '../src/syntax/types/OptionalType.js'
import { PromiseType } from '../src/syntax/types/PromiseType.js'
import { RecordType } from '../src/syntax/types/RecordType.js'
import { StringType } from '../src/syntax/types/StringType.js'
import { TupleType } from '../src/syntax/types/TupleType.js'
import { VariantType } from '../src/syntax/types/VariantType.js'
import { VoidType } from '../src/syntax/types/VoidType.js'

const config = new NitroConfig(
  NitroUserConfigSchema.parse({
    cxxNamespace: ['tests'],
    ios: { iosModuleName: 'CallbackTests' },
    android: {
      androidNamespace: ['tests'],
      androidCxxLibName: 'CallbackTests',
    },
    autolinking: {},
  })
)
const configProperty = Object.getOwnPropertyDescriptor(NitroConfig, 'current')!
Object.defineProperty(NitroConfig, 'current', { get: () => config })
afterAll(() => Object.defineProperty(NitroConfig, 'current', configProperty))

const callback = new CallbackType(new VoidType(), [
  new NamedWrappingType('value', new NumberType()),
])
const parameter = new Parameter('callback', callback)
const spec: HybridObjectSpec = {
  name: 'Callbacks',
  language: 'swift',
  properties: [],
  methods: [],
  baseTypes: [],
  isHybridView: false,
  config,
}

test('only direct Swift callback parameters borrow inline callbacks', () => {
  const method = new Method('roundtrip', callback, [parameter])
  expect(method.getCode('swift')).toBe(
    'func roundtrip(callback: borrowing some InlineCallback<(/* value */ Double), Void> & ~Copyable & ~Escapable) throws -> any Callback<(/* value */ Double), Void>'
  )
  expect(new Property('callback', callback, false).getCode('swift')).toBe(
    'var callback: any Callback<(/* value */ Double), Void> { get set }'
  )
  expect(callback.getCode('swift')).toBe(
    'any Callback<(/* value */ Double), Void>'
  )
  expect(parameter.getCode('c++')).toBe(
    'const Callback<void(double /* value */)>& callback'
  )
  expect(parameter.getCode('kotlin')).toBe('callback: (value: Double) -> Unit')
})

test.each([
  new OptionalType(callback),
  new ArrayType(callback),
  new RecordType(new StringType(), callback),
  new PromiseType(callback),
  new TupleType([callback]),
  new VariantType([callback, new NumberType()]),
])('parameter context does not reach callbacks nested in $kind', (type) => {
  expect(new Parameter('value', type).getCode('swift')).not.toContain(
    'InlineCallback'
  )
  expect(new Parameter('value', type).getCode('swift')).not.toContain(
    'borrowing'
  )
  if (type.kind !== 'tuple')
    expect(wrapSwiftType(type, 'parameter')).not.toBeInstanceOf(
      SwiftInlineCallbackType
    )
})

test('callbacks used as callback arguments and results remain escapable', () => {
  const nested = new CallbackType(callback, [
    new NamedWrappingType('inner', callback),
  ])
  const code = new Parameter('outer', nested).getCode('swift')
  expect(code.match(/InlineCallback/g)).toHaveLength(1)
  expect(code.match(/any Callback/g)).toHaveLength(2)
  expect(code.match(/borrowing/g)).toHaveLength(1)
})

test('Swift method registration decodes the inline C++ representation', () => {
  const method = new Method('invoke', new VoidType(), [parameter])
  const bridge = createSwiftHybridMethod(
    spec,
    method,
    method.name,
    'method',
    true
  )
  expect(bridge.cppHeaderDeclarations).toContain(
    'void invoke_Swift(const InlineCallback<void(double)>& callback);'
  )
  expect(bridge.cppMethodRegistrations.join('\n')).toContain(
    '&HybridCallbacksSpecSwift::invoke_Swift'
  )
  expect(bridge.swiftMethodImplementations.join('\n')).toContain(
    'callback: borrowing margelo.nitro.tests.swift_bridge.InlineCallback_void_double'
  )
  expect(bridge.swiftMethodImplementations.join('\n')).toContain(
    '__implementation.invoke(callback: callback)'
  )
  expect(bridge.swiftMethodImplementations.join('\n')).not.toContain(
    '.escape()'
  )
})

test('property setters retain their escaped callback representation', () => {
  const setter = new Property('callback', callback, false).cppSetter!
  const bridge = createSwiftHybridMethod(
    spec,
    setter,
    'callback',
    'setter',
    false
  )
  expect(bridge.cppHeaderDeclarations.join('\n')).not.toContain(
    'InlineCallback'
  )
  expect(bridge.swiftMethodImplementations.join('\n')).not.toContain(
    'borrowing'
  )
})

test('inline callbacks generate both the synchronous bridge and explicit escape support', () => {
  const inline = wrapSwiftType(
    parameter.type,
    'parameter'
  ) as SwiftInlineCallbackType
  expect(inline).toBeInstanceOf(SwiftInlineCallbackType)
  const files = inline.getExtraFiles()
  const file = files.find(
    (file) => file.name === 'InlineCallback_void_double.swift'
  )!
  expect(file.content).toContain('return __call(arguments)')
  expect(file.content).toContain(
    'public typealias Escaped = Callback_void_double'
  )
  expect(files.some((file) => file.name === 'Callback_void_double.swift')).toBe(
    true
  )
})

test('Swift-native callback arguments and results use borrowed pointer adapters', () => {
  const type = new CallbackType(new StringType(), [
    new NamedWrappingType('value', new StringType()),
  ])
  const inline = wrapSwiftType(type, 'parameter') as SwiftInlineCallbackType
  const file = inline
    .getExtraFiles()
    .find((file) => file.name.startsWith('InlineCallback_'))!
  expect(file.content).toContain('withUnsafePointer(to: arguments)')
  expect(file.content).toContain(
    'withUnsafeTemporaryAllocation(of: String.self'
  )
  expect(file.content).toContain('result.baseAddress!.move()')
  const helpers = inline.requiredCppHelpers
    .map((helper) => helper.implementation?.code)
    .join('\n')
  expect(helpers).toContain(
    'callback.call(NitroModulesAppleSwift::copySwiftValue<swift::String>(param0))'
  )
})
