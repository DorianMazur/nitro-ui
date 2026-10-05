import type { SourceImport } from '../../SourceFile.js'
import { NamedWrappingType } from '../../types/NamedWrappingType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftNamedType
  extends NamedWrappingType<SwiftType>
  implements SwiftType
{
  get canImportFromCpp(): boolean {
    return this.type.canImportFromCpp
  }
  get needsSwiftConversion(): boolean {
    return this.type.needsSwiftConversion
  }
  get requiredForwardDeclarations(): string[] {
    return this.type.requiredForwardDeclarations
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return this.type.requiredDeclarationIncludes
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return this.type.requiredImplementationIncludes
  }

  fromSwift(value: string): string {
    return this.type.fromSwift(value)
  }
  toSwift(value: string): string {
    return this.type.toSwift(value)
  }
}
