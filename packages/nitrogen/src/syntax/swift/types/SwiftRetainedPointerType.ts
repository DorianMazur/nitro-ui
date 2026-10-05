import type { SwiftType } from './SwiftType.js'
import { SwiftUnsafeVoidPointerType } from './SwiftUnsafeVoidPointerType.js'

/** An opaque object pointer transferring one retain to its receiver. */
export class SwiftRetainedPointerType extends SwiftUnsafeVoidPointerType {
  constructor(readonly pointee: SwiftType) {
    super()
    if (!pointee.isReferenceType) {
      throw new Error(
        `Cannot retain ${pointee.getCode('swift')}: expected a reference type`
      )
    }
  }

  override readonly needsSwiftConversion = true

  override fromSwift(value: string): string {
    return this.retain(this.pointee.fromSwift(value), 'swift')
  }
  override toSwift(pointer: string): string {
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
