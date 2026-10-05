import type { SwiftType } from './SwiftType.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { SwiftCallType } from './SwiftCallType.js'

/** An opaque object pointer transferring one retain to its receiver. */
export class SwiftRetainedPointerType
  extends SwiftCallType
  implements SwiftType
{
  constructor(pointee: SwiftType) {
    super(pointee)
    if (!pointee.isReferenceType) {
      throw new Error(
        `Cannot retain ${pointee.getCode('swift')}: expected a reference type`
      )
    }
  }

  get pointee(): SwiftType {
    return this.valueType
  }

  override get kind() {
    return 'unsafe-void-pointer' as const
  }
  override get canBePassedByReference(): boolean {
    return false
  }
  override get returnType(): SwiftType {
    return this
  }
  override get cppResultType(): SwiftType {
    return this
  }
  override get needsAdapter(): boolean {
    return true
  }
  readonly canImportFromCpp = true
  readonly canExportToCpp = true
  readonly isReferenceType = false
  readonly needsSwiftConversion = true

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
  protected override convertFromSwift(value: string): string {
    return this.fromSwift(value)
  }
  override toCpp(pointer: string): string {
    return this.takeRetained(pointer, 'c++')
  }

  fromSwift(value: string): string {
    return this.retain(this.pointee.fromSwift(value), 'swift')
  }
  override withCppArgument(
    value: string,
    _name: string,
    body: (argument: string) => string
  ): string {
    return body(this.retain(value, 'c++'))
  }
  override returnCpp(value: string): string {
    return `return ${this.retain(value, 'c++')};`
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
  override toSwift(pointer: string, closure = false): string {
    if (closure) pointer = `${pointer}!`
    return this.pointee.toSwift(this.takeRetained(pointer, 'swift'))
  }

  /** Transfers a retain of the pointee's bridge representation. */
  retain(value: string, language: 'swift' | 'c++'): string {
    switch (language) {
      case 'swift':
        return `Unmanaged.passRetained(${value}).toOpaque()`
      case 'c++':
        return `${value}.toUnsafe()`
    }
  }

  /** Consumes one retain and recovers the pointee's bridge representation. */
  takeRetained(pointer: string, language: 'swift' | 'c++'): string {
    switch (language) {
      case 'swift':
        return `Unmanaged<${this.pointee.getCode('swift')}>.fromOpaque(${pointer}).takeRetainedValue()`
      case 'c++':
        return `${this.pointee.getCode('c++')}::fromUnsafe(${pointer})`
    }
  }
}
