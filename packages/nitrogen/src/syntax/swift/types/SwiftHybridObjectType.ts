import type { Language } from '../../../getPlatformSpecs.js'
import { getHybridObjectName } from '../../getHybridObjectName.js'
import { HybridObjectType } from '../../types/HybridObjectType.js'

export class SwiftHybridObjectType extends HybridObjectType {
  constructor(type: HybridObjectType) {
    super(
      type.hybridObjectName,
      type.implementationLanguage,
      type.baseTypes,
      type.sourceConfig
    )
  }

  override getCode(language: Language): string {
    const name = getHybridObjectName(this.hybridObjectName).HybridTSpecCxx
    return language === 'c++'
      ? `${this.sourceConfig.getIosModuleName()}::${name}`
      : name
  }

  fromSwift(value: string): string {
    return `${value}.getCxxWrapper()`
  }
  toSwift(value: string): string {
    return `${value}.get${getHybridObjectName(this.hybridObjectName).HybridTSpec}()`
  }
}
