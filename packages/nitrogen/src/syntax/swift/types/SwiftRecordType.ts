import { escapeCppName } from '../../helpers.js'
import type { SourceFile } from '../../SourceFile.js'
import { RecordType } from '../../types/RecordType.js'
import { createSwiftRecordBridge } from '../SwiftRecord.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { getForwardDeclaration } from '../../c++/getForwardDeclaration.js'
import type { SourceImport } from '../../SourceFile.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftRecordType extends RecordType implements SwiftType {
  override readonly keyType: SwiftType
  override readonly valueType: SwiftType

  constructor(readonly type: RecordType) {
    const keyType = wrapSwiftType(type.keyType)
    const valueType = wrapSwiftType(type.valueType)
    super(keyType, valueType)
    this.keyType = keyType
    this.valueType = valueType
  }

  get name(): string {
    return `Record_${escapeCppName(this.keyType.getCode('c++'))}_${escapeCppName(this.valueType.getCode('c++'))}`
  }
  get needsSwiftConversion(): boolean {
    return true
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.keyType.getExtraFiles(),
      ...this.valueType.getExtraFiles(),
      ...createSwiftRecordBridge(this),
    ]
  }

  fromSwift(value: string): string {
    return `${this.name}(${value})`
  }
  toSwift(value: string): string {
    return `${value}.dictionary`
  }

  readonly canImportFromCpp = false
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
      ...this.keyType.requiredImplementationIncludes,
      ...this.valueType.requiredImplementationIncludes,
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
