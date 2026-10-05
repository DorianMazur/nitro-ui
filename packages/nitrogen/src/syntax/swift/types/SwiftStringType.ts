import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceImport } from '../../SourceFile.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { StringType } from '../../types/StringType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftStringType extends StringType implements SwiftType {
  get canExportToCpp(): boolean {
    return true
  }
  get isReferenceType(): boolean {
    return false
  }

  get canImportFromCpp(): boolean {
    // Swift cannot import C++ signatures that return swift::String.
    // TODO: Remove the pointer adapter when Swift supports round-tripping it:
    // https://github.com/swiftlang/swift/issues/76024
    return false
  }

  readonly needsSwiftConversion = false
  fromSwift(value: string): string {
    return value
  }
  toSwift(value: string): string {
    return value
  }

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'swift::String'
      default:
        return super.getCode(language)
    }
  }

  get requiredCppHelpers(): CppHelper[] {
    return []
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    const imports: SourceImport[] = [
      {
        language: 'c++',
        name: 'NitroModulesAppleSwift-Swift.h',
        space: 'user',
        forwardDeclaration: 'namespace swift { class String; }',
      },
    ]
    if (context === 'implementation') {
      imports.push({
        language: 'c++',
        name: 'NitroModulesSwiftBridge/JSIConverter+SwiftString.hpp',
        space: 'system',
      })
    }
    return imports
  }
}
