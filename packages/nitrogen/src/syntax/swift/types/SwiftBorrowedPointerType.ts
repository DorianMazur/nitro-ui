import { indent } from '../../../utils.js'
import type { SwiftType } from './SwiftType.js'

/** Initialized Swift storage borrowed for the duration of a call. */
export class SwiftBorrowedPointerType {
  constructor(readonly pointee: SwiftType) {}

  getCode(language: 'swift' | 'c++'): string {
    switch (language) {
      case 'swift':
        return 'UnsafeRawPointer'
      case 'c++':
        return 'const void*'
    }
  }

  /** Copies the bridge value from Swift storage without consuming it. */
  copyValue(pointer: string, language: 'swift' | 'c++'): string {
    switch (language) {
      case 'swift':
        return `${pointer}.load(as: ${this.pointee.getCode('swift')}.self)`
      case 'c++':
        return `NitroModulesAppleSwift::copySwiftValue<${this.pointee.getCode('c++')}>(${pointer})`
    }
  }

  toSwift(pointer: string): string {
    return this.pointee.toSwift(this.copyValue(pointer, 'swift'))
  }

  // Borrowing needs a scope, so this deliberately has no fromSwift expression.
  withPointer(
    value: string,
    pointer: string,
    returnType: string,
    body: string
  ): string {
    return `
withUnsafePointer(to: ${this.pointee.fromSwift(value)}) { (${pointer}: UnsafePointer<${this.pointee.getCode('swift')}>) -> ${returnType} in
  ${indent(body, '  ')}
}
`.trim()
  }

  withCppPointer(value: string, consumer: string): string {
    return `NitroModulesAppleSwift::withSwiftValue(${value}, ${consumer})`
  }
}
