import type { Language } from '../../../getPlatformSpecs.js'
import { AnyJSONType } from '../../types/AnyJSONType.js'

export class SwiftAnyJSONType extends AnyJSONType {
  override getCode(language: Language): string {
    return language === 'c++'
      ? 'NitroModulesAppleSwift::AnyJSON'
      : super.getCode(language)
  }
}
