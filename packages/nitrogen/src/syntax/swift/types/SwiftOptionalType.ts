import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile } from '../../SourceFile.js'
import { OptionalType } from '../../types/OptionalType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftOptionalType extends OptionalType implements SwiftType {
  override readonly wrappingType: SwiftType

  constructor(type: OptionalType) {
    const inner = wrapSwiftType(type.wrappingType)
    super(inner)
    this.wrappingType = inner
  }

  get canImportFromCpp(): boolean {
    return false
  }
  get needsSwiftConversion(): boolean {
    return this.wrappingType.needsSwiftConversion
  }

  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return `swift::Optional<${this.wrappingType.getCode(language, options)}>`
      case 'swift':
        return `(${this.wrappingType.getCode(language, options)})?`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return this.wrappingType.getExtraFiles()
  }

  fromSwift(value: string): string {
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.wrappingType.fromSwift('$0')} }`
    }
    return value
  }

  toSwift(value: string): string {
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.wrappingType.toSwift('$0')} }`
    }
    return value
  }
}
