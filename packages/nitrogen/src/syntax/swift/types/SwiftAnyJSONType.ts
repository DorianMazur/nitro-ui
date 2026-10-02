import type { Language } from '../../../getPlatformSpecs.js'
import { AnyJSONType } from '../../types/AnyJSONType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftAnyJSONType extends AnyJSONType implements SwiftType {
  get canImportFromCpp(): boolean {
    return false
  }

  readonly needsSwiftConversion = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'NitroModulesAppleSwift::AnyJSON'
      default:
        return super.getCode(language)
    }
  }
}
