import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import { OptionalType } from '../../types/OptionalType.js'
import type { GetCodeOptions } from '../../types/Type.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftOptionalType extends OptionalType implements SwiftType {
  override readonly wrappingType: SwiftType

  constructor(type: OptionalType) {
    const wrappingType = wrapSwiftType(type.wrappingType)
    super(wrappingType)
    this.wrappingType = wrappingType
  }

  get canImportFromCpp(): boolean {
    return false
  }
  get needsSwiftConversion(): boolean {
    return this.wrappingType.needsSwiftConversion
  }

  override getCode(language: Language, options?: GetCodeOptions): string {
    switch (language) {
      case 'c++':
        return `swift::Optional<${this.wrappingType.getCode(language, options)}>`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return this.wrappingType.getExtraFiles()
  }

  fromSwift(value: string): string {
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.wrappingType.fromSwift('$0')} }`
    }
    return value
  }

  toSwift(value: string): string {
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.wrappingType.toSwift('$0')} }`
    }
    return value
  }

  get requiredForwardDeclarations(): string[] {
    return this.wrappingType.requiredForwardDeclarations
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return this.wrappingType.requiredDeclarationIncludes
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return [
      ...this.wrappingType.requiredImplementationIncludes,
      {
        name: 'NitroModulesSwiftBridge/JSIConverter+SwiftOptional.hpp',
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
