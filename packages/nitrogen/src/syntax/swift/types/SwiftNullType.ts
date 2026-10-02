import type { Language } from '../../../getPlatformSpecs.js'
import { NullType } from '../../types/NullType.js'

// Swift cannot export a zero-sized enum to C++ yet.
export class SwiftNullType extends NullType {
  override getCode(language: Language): string {
    return language === 'c++'
      ? 'margelo::nitro::SwiftNull'
      : 'margelo.nitro.SwiftNull'
  }
  fromSwift(_value: string): string {
    return 'margelo.nitro.SwiftNull()'
  }
  toSwift(_value: string): string {
    return 'NullType.null'
  }
}
