import type { SourceFile } from '../../SourceFile.js'
import { StructType } from '../../types/StructType.js'
import { createSwiftStructBridge } from '../SwiftStruct.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftStructType extends StructType implements SwiftType {
  constructor(readonly type: StructType) {
    super(type.structName, type.properties)
  }

  get name(): string {
    return this.type.structName
  }
  override getExtraFiles(): SourceFile[] {
    return [
      ...this.type.properties.flatMap((p) => wrapSwiftType(p).getExtraFiles()),
      ...createSwiftStructBridge(this),
    ]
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

  get requiredForwardDeclarations(): string[] {
    return [this.forwardDeclaration]
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return []
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return [
      ...this.type.properties.flatMap(
        (p) => wrapSwiftType(p).requiredImplementationIncludes
      ),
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
