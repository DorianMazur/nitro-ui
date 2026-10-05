import { indent } from '../../../utils.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftVoidType } from './SwiftVoidType.js'
import { SwiftCallType } from './SwiftCallType.js'

/** Storage that the callee must initialize with exactly one bridge value. */
export class SwiftOutPointerType extends SwiftCallType {
  private readonly voidType = new SwiftVoidType()
  override get kind() {
    return 'unsafe-void-pointer' as const
  }
  override get canBePassedByReference(): boolean {
    return false
  }
  override get needsAdapter(): boolean {
    return true
  }
  override get returnType(): SwiftType {
    return this.voidType
  }
  get pointee() {
    return this.valueType
  }

  override getExtraParameters(
    language: 'swift' | 'c++',
    name: string,
    closure = false
  ): string[] {
    switch (language) {
      case 'swift':
        return [`${name}: ${this.getCode('swift')}${closure ? '?' : ''}`]
      case 'c++':
        return [`${this.getCode('c++')} NON_NULL ${name}`.trim()]
    }
  }
  override callSwift(
    returnType: string,
    invoke: (extraArguments: string[]) => string
  ): string {
    const type = this.pointee.getCode('swift')
    return `
return withUnsafeTemporaryAllocation(of: ${type}.self, capacity: 1) { (result: UnsafeMutableBufferPointer<${type}>) -> ${returnType} in
  ${indent(invoke(['result.baseAddress!']), '  ')}
  let value = result.baseAddress!.move()
  return ${this.pointee.toSwift('value')}
}
`.trim()
  }
  override callCpp(invoke: (extraArguments: string[]) => string): string {
    return `
withSwiftResult<${this.pointee.getCode('c++')}>([&](${this.getCode('c++')} __outResult) {
  return ${invoke(['__outResult'])};
})
`.trim()
  }
  override returnCpp(value: string, outName: string): string {
    return `${this.initialize(outName, value, 'c++')};`
  }
  override returnSwift(
    value: string,
    outName: string,
    result?: string
  ): string {
    const body = `
let value = ${this.pointee.fromSwift(value)}
${this.initialize(outName, 'value', 'swift')}
`.trim()
    if (result == null) return body
    return `
${body}
return ${result}.withValue()
`.trim()
  }
  override withCppResult(
    body: (extraArguments: string[], store: (value: string) => string) => string
  ): string {
    const initialize = `
[&](${this.getCode('c++')} result) {
  ${indent(
    body(['result'], (value) => `${value};`),
    '  '
  )}
}
`.trim()
    return `return NitroModulesAppleSwift::makeSwiftValue<${this.pointee.getCode('c++')}>(${initialize});`
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'swift':
        return 'UnsafeMutableRawPointer'
      case 'c++':
        return 'void*'
      default:
        throw new Error(`Swift pointers cannot be represented in ${language}`)
    }
  }

  /** Initializes storage with an already-converted bridge value. */
  private initialize(
    pointer: string,
    value: string,
    language: 'swift' | 'c++'
  ): string {
    switch (language) {
      case 'swift':
        return `${pointer}.assumingMemoryBound(to: ${this.pointee.getCode('swift')}.self).initialize(to: ${value})`
      case 'c++':
        return `NitroModulesAppleSwift::initializeSwiftValue(${pointer}, ${value})`
    }
  }
}
