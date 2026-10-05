import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import { ArrayType } from '../../types/ArrayType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftArrayType extends ArrayType implements SwiftType {
  override readonly itemType: SwiftType

  constructor(type: ArrayType) {
    const itemType = wrapSwiftType(type.itemType)
    super(itemType)
    this.itemType = itemType
  }

  get canImportFromCpp(): boolean {
    return false
  }
  get needsSwiftConversion(): boolean {
    return this.itemType.needsSwiftConversion
  }

  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return `swift::Array<${this.itemType.getCode(language, options)}>`
      case 'swift':
        return `[${this.itemType.getCode(language, options)}]`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return this.itemType.getExtraFiles()
  }

  fromSwift(value: string): string {
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.itemType.fromSwift('$0')} }`
    }
    return value
  }

  toSwift(value: string): string {
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.itemType.toSwift('$0')} }`
    }
    return value
  }

  get requiredForwardDeclarations(): string[] {
    return this.itemType.requiredForwardDeclarations
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return this.itemType.requiredDeclarationIncludes
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return [
      ...this.itemType.requiredImplementationIncludes,
      {
        name: 'NitroModulesSwiftBridge/JSIConverter+SwiftArray.hpp',
        language: 'c++',
        space: 'system',
      },
    ]
  }

  override getRequiredImports(language: Language): SourceImport[] {
    switch (language) {
      case 'c++':
        return [
          ...this.requiredDeclarationIncludes,
          ...this.requiredImplementationIncludes,
        ]
      default:
        return super.getRequiredImports(language)
    }
  }
}
