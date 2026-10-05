import type { SourceImport } from '../../SourceFile.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { ErrorType } from '../../types/ErrorType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftErrorType extends ErrorType implements SwiftType {
  readonly canImportFromCpp = true

  get needsSwiftConversion(): boolean {
    return true
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'swift':
        return 'std.exception_ptr'
      default:
        return super.getCode(language)
    }
  }

  get requiredForwardDeclarations(): string[] {
    return []
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return this.getRequiredImports('c++')
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return []
  }

  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }
  toSwift(value: string): string {
    return `RuntimeError.from(cppError: ${value})`
  }
}
