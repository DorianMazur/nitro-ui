import type { SourceFile } from '../../SourceFile.js'
import { VariantType } from '../../types/VariantType.js'
import { createSwiftVariant } from '../SwiftVariant.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftVariantType extends VariantType implements SwiftType {
  constructor(readonly type: VariantType) {
    super(type.variants, type.aliasName)
  }

  get name(): string {
    return this.type.getAliasName('swift')
  }
  override getExtraFiles(): SourceFile[] {
    return [
      ...this.type.variants.flatMap((v) => wrapSwiftType(v).getExtraFiles()),
      ...createSwiftVariant(this),
    ]
  }

  readonly canImportFromCpp = false
  readonly needsSwiftConversion = true
  fromSwift(value: string): string {
    return `${this.name}_cxx(${value})`
  }
  toSwift(value: string): string {
    return `${value}.value`
  }
  get moduleName(): string {
    return NitroConfig.current.getIosModuleName()
  }
  get forwardDeclaration(): string {
    return getForwardDeclaration('class', `${this.name}_cxx`, this.moduleName)
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `${this.moduleName}::${this.name}_cxx`
      case 'swift':
        return `${this.name}_cxx`
      default:
        return super.getCode(language)
    }
  }

  override getRequiredImports(language: Language): SourceImport[] {
    const imports = super.getRequiredImports(language)
    if (language === 'c++') {
      imports.push({
        name: `JSIConverter+${this.name}.hpp`,
        language,
        space: 'user',
        forwardDeclaration: this.forwardDeclaration,
      })
    }
    return imports
  }
}
