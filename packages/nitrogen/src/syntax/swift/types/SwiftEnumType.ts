import type { SourceFile } from '../../SourceFile.js'
import { EnumType } from '../../types/EnumType.js'
import { createSwiftEnumBridge } from '../SwiftEnum.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftEnumType extends EnumType implements SwiftType {
  constructor(readonly type: EnumType) {
    super(type)
  }

  get name(): string {
    return this.type.enumName
  }
  override getExtraFiles(): SourceFile[] {
    return createSwiftEnumBridge(this)
  }

  readonly canImportFromCpp = false
  readonly needsSwiftConversion = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }
  get moduleName(): string {
    return NitroConfig.current.getIosModuleName()
  }
  get forwardDeclaration(): string {
    return getForwardDeclaration('class', this.name, this.moduleName)
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `${this.moduleName}::${this.name}`
      case 'swift':
        return this.name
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
