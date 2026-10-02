import type { Language } from '../../../getPlatformSpecs.js'
import { ArrayType } from '../../types/ArrayType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { fromSwift, toSwift, needsSwiftConversion } from '../SwiftType.js'

export class SwiftArrayType extends ArrayType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    return language === 'c++'
      ? `swift::Array<${this.itemType.getCode(language, options)}>`
      : super.getCode(language, options)
  }

  fromSwift(value: string): string {
    return needsSwiftConversion(this.itemType)
      ? `${value}.map { ${fromSwift(this.itemType, '$0')} }`
      : value
  }

  toSwift(value: string): string {
    return needsSwiftConversion(this.itemType)
      ? `${value}.map { ${toSwift(this.itemType, '$0')} }`
      : value
  }
}
