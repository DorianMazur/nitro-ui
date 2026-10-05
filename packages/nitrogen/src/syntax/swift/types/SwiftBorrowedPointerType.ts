import { indent } from '../../../utils.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { SwiftCallType } from './SwiftCallType.js'

/** Initialized Swift storage borrowed for the duration of a call. */
export class SwiftBorrowedPointerType extends SwiftCallType {
  override get kind() {
    return 'unsafe-void-pointer' as const
  }
  override get canBePassedByReference(): boolean {
    return false
  }
  override get needsAdapter(): boolean {
    return true
  }
  override get needsScope(): boolean {
    return true
  }
  get pointee() {
    return this.valueType
  }

  override getParameterCode(
    language: 'swift' | 'c++',
    name: string,
    closure = false
  ): string {
    switch (language) {
      case 'swift':
        return `${name}: ${this.getCode('swift')}${closure ? '?' : ''}`
      case 'c++':
        return `${this.getCode('c++')} NON_NULL ${name}`.trim()
    }
  }

  override withSwiftArgument(
    value: string,
    name: string,
    returnType: string,
    body: (argument: string) => string
  ): string {
    return `
return withUnsafePointer(to: ${this.pointee.fromSwift(value)}) { (${name}: UnsafePointer<${this.pointee.getCode('swift')}>) -> ${returnType} in
  ${indent(body(name), '  ')}
}
`.trim()
  }
  override withCppArgument(
    value: string,
    name: string,
    body: (argument: string) => string,
    onError?: string
  ): string {
    let scope = body(name)
    if (onError != null) {
      // Never unwind a C++ exception through Swift's borrowed storage scope.
      scope = `
try {
  ${indent(scope, '  ')}
} catch (...) {
  ${indent(onError, '  ')}
}
`.trim()
    }
    const consumer = `
[&](${this.getCode('c++')} ${name}) {
  ${indent(scope, '  ')}
}
`.trim()
    return `NitroModulesAppleSwift::withSwiftValue(${value}, ${consumer});`
  }
  override toCpp(value: string): string {
    return this.copyValue(value, 'c++')
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'swift':
        return 'UnsafeRawPointer'
      case 'c++':
        return 'const void*'
      default:
        throw new Error(`Swift pointers cannot be represented in ${language}`)
    }
  }

  /** Copies the bridge value from Swift storage without consuming it. */
  private copyValue(pointer: string, language: 'swift' | 'c++'): string {
    switch (language) {
      case 'swift':
        return `${pointer}.load(as: ${this.pointee.getCode('swift')}.self)`
      case 'c++':
        return `NitroModulesAppleSwift::copySwiftValue<${this.pointee.getCode('c++')}>(${pointer})`
    }
  }

  override toSwift(pointer: string, closure = false): string {
    if (closure) pointer = `${pointer}!`
    return this.pointee.toSwift(this.copyValue(pointer, 'swift'))
  }
}
