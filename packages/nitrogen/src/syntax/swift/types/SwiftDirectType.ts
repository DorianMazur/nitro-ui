import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions, Type } from '../../types/Type.js'
import type { SwiftType } from './SwiftType.js'

/** Imports a C++ type whose Swift representation is identical. */
export class SwiftDirectType implements SwiftType {
  constructor(readonly type: Type) {}

  get kind() {
    return this.type.kind
  }
  get canBePassedByReference() {
    return this.type.canBePassedByReference
  }
  get isEquatable() {
    return this.type.isEquatable
  }
  get canImportFromCpp(): boolean {
    return true
  }
  get needsSwiftConversion(): boolean {
    return false
  }

  getCode(language: Language, options?: GetCodeOptions): string {
    return this.type.getCode(language, options)
  }
  get requiredForwardDeclarations(): string[] {
    return []
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return this.type.getRequiredImports('c++')
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return []
  }

  getRequiredImports(language: Language): SourceImport[] {
    return this.type.getRequiredImports(language)
  }
  getExtraFiles(): SourceFile[] {
    return this.type.getExtraFiles()
  }
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }
}
