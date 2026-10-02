import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import {
  CallbackType,
  type GetCallbackCodeOptions,
} from '../../types/CallbackType.js'

export class SwiftCallbackType extends CallbackType {
  override getCode(
    language: Language,
    options?: GetCallbackCodeOptions
  ): string {
    return language === 'swift'
      ? `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.specializationName}`
      : super.getCode(language, options)
  }

  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }
  toSwift(value: string): string {
    return value
  }
}
