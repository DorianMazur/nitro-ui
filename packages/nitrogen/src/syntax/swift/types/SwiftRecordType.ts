import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { RecordType } from '../../types/RecordType.js'
import type { GetCodeOptions } from '../../types/Type.js'

export class SwiftRecordType extends RecordType {
  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'c++': {
        const name = this.specializationName
        if (options?.fullyQualified === false) return name
        return `${NitroConfig.current.getIosModuleName()}::${name}`
      }
      case 'swift':
        return this.specializationName
      default:
        return super.getCode(language, options)
    }
  }
  fromSwift(value: string): string {
    return `${this.specializationName}(${value})`
  }
  toSwift(value: string): string {
    return `${value}.dictionary`
  }
}
