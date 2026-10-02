import type { Language } from '../../../getPlatformSpecs.js'
import { NullType } from '../../types/NullType.js'

export class SwiftNullType extends NullType {
  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'NitroModulesAppleSwift::NullType'
      default:
        return super.getCode(language)
    }
  }
}
