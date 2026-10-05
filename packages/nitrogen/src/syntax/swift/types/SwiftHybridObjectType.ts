import type { SourceFile } from '../../SourceFile.js'
import { getHybridObjectName } from '../../getHybridObjectName.js'
import { HybridObjectType } from '../../types/HybridObjectType.js'
import { createSwiftHybridObjectConverter } from '../SwiftHybridObjectHelpers.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftHybridObjectType
  extends HybridObjectType
  implements SwiftType
{
  constructor(readonly type: HybridObjectType) {
    super(
      type.hybridObjectName,
      type.implementationLanguage,
      type.baseTypes,
      type.sourceConfig
    )
  }

  get name(): string {
    return getHybridObjectName(this.type.hybridObjectName).HybridTSpecCxx
  }
  get moduleName(): string {
    return this.type.sourceConfig.getIosModuleName()
  }
  get needsSwiftConversion(): boolean {
    return true
  }

  override getExtraFiles(): SourceFile[] {
    return createSwiftHybridObjectConverter(this)
  }
  fromSwift(value: string): string {
    return `${value}.getCxxWrapper()`
  }
  toSwift(value: string): string {
    return `${value}.get${getHybridObjectName(this.type.hybridObjectName).HybridTSpec}()`
  }

  readonly canImportFromCpp = false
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

  get requiredForwardDeclarations(): string[] {
    return [this.forwardDeclaration]
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return []
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return [
      ...this.type.getRequiredImports('c++'),
      { name: `JSIConverter+${this.name}.hpp`, language: 'c++', space: 'user' },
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
