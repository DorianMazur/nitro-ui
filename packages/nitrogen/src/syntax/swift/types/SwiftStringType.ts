import type { Language } from '../../../getPlatformSpecs.js'
import { StringType } from '../../types/StringType.js'

export class SwiftStringType extends StringType {
  override getCode(language: Language): string {
    return language === 'c++' ? 'swift::String' : super.getCode(language)
  }
}
