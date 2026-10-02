import type { Language } from '../../../getPlatformSpecs.js'
import { StringType } from '../../types/StringType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftStringType extends StringType implements SwiftType {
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
        return 'swift::String'
      default:
        return super.getCode(language)
    }
  }
}
