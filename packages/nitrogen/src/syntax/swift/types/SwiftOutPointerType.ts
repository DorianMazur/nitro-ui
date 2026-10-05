import { indent } from '../../../utils.js'
import type { SwiftType } from './SwiftType.js'

/** Storage that the callee must initialize with exactly one bridge value. */
export class SwiftOutPointerType {
  constructor(readonly pointee: SwiftType) {}

  getCode(language: 'swift' | 'c++'): string {
    switch (language) {
      case 'swift':
        return 'UnsafeMutableRawPointer'
      case 'c++':
        return 'void*'
    }
  }

  /** Initializes storage with an already-converted bridge value. */
  initialize(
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

  withStorage(
    name: string,
    returnType: string,
    initialize: (pointer: string) => string
  ): string {
    const type = this.pointee.getCode('swift')
    return `
withUnsafeTemporaryAllocation(of: ${type}.self, capacity: 1) { (${name}: UnsafeMutableBufferPointer<${type}>) -> ${returnType} in
  ${indent(initialize(`${name}.baseAddress!`), '  ')}
  let value = ${name}.baseAddress!.move()
  return ${this.pointee.toSwift('value')}
}
`.trim()
  }

  withCppStorage(initialize: string): string {
    return `NitroModulesAppleSwift::makeSwiftValue<${this.pointee.getCode('c++')}>(${initialize})`
  }
}
