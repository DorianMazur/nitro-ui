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
      default:
        return super.getCode(language, options)
    }
  }
}
