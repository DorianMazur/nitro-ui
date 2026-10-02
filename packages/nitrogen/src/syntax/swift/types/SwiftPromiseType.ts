import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { PromiseType } from '../../types/PromiseType.js'
import type { GetCodeOptions } from '../../types/Type.js'

export class SwiftPromiseType extends PromiseType {
  override getCode(language: Language, options?: GetCodeOptions): string {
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
