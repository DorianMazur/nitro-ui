import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { EnumType } from '../../types/EnumType.js'
import type { Type } from '../../types/Type.js'

export class SwiftEnumType implements Type {
  constructor(readonly type: EnumType) {}
  get kind() {
    return this.type.kind
  }
  get canBePassedByReference() {
    return false
  }
  get isEquatable() {
    return true
  }
  get name() {
    return `Enum_${this.type.enumName}`
  }
  getCode(language: Language): string {
    return language === 'c++'
      ? `${NitroConfig.current.getIosModuleName()}::${this.name}`
      : this.name
  }
  getExtraFiles() {
    return this.type.getExtraFiles()
  }
  getRequiredImports(language: Language) {
    return this.type.getRequiredImports(language)
  }
  fromSwift(value: string): string {
    return `${this.name}(rawValue: ${value}.rawValue)`
  }
  toSwift(value: string): string {
    return `${this.type.enumName}(rawValue: ${value}.rawValue)!`
  }
}
