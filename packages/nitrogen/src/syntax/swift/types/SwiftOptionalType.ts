import type { Language } from '../../../getPlatformSpecs.js'
import { OptionalType } from '../../types/OptionalType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { fromSwift, toSwift, needsSwiftConversion } from '../SwiftType.js'

export class SwiftOptionalType extends OptionalType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    return language === 'c++'
      ? `swift::Optional<${this.wrappingType.getCode(language, options)}>`
      : super.getCode(language, options)
  }

  fromSwift(value: string): string {
    return needsSwiftConversion(this.wrappingType)
      ? `${value}.map { ${fromSwift(this.wrappingType, '$0')} }`
      : value
  }

  toSwift(value: string): string {
    return needsSwiftConversion(this.wrappingType)
      ? `${value}.map { ${toSwift(this.wrappingType, '$0')} }`
      : value
  }
}
