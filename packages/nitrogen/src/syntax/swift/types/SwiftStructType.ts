import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { StructType } from '../../types/StructType.js'

export class SwiftStructType extends StructType {
  override getCode(language: Language): string {
    return language === 'c++'
      ? `${NitroConfig.current.getIosModuleName()}::${this.structName}`
      : this.structName
  }
}
