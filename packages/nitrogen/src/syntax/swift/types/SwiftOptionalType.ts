import type { CppHelper } from '../../c++/CppHelper.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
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

  get canExportToCpp(): boolean {
    return this.wrappingType.canExportToCpp
  }
  get isReferenceType(): boolean {
    return false
  }
  get hasExportedSwiftMetadata(): boolean {
    return this.wrappingType.hasExportedSwiftMetadata
  }

  /**
   * C++ cannot create a `swift::Optional` of a type without exported Swift metadata,
   * so such optionals cross the boundary as `std::optional`.
   */
  get isCppOptional(): boolean {
    return !this.wrappingType.hasExportedSwiftMetadata
  }
  /** The bridge alias that lets Swift name the `std::optional` specialization. */
  get cppOptionalAlias(): string {
    return escapeCppName(this.getCode('c++', { context: 'type-argument' }))
  }

  get canImportFromCpp(): boolean {
    // Swift imports std::optional, but not swift::Optional.
    // TODO: Import swift::Optional directly once Swift supports round-tripping it:
    // https://github.com/swiftlang/swift/issues/76024
    return this.isCppOptional
  }
  get requiresExplicitSwiftTarget(): boolean {
    return this.wrappingType.requiresExplicitSwiftTarget
  }
  get needsSwiftConversion(): boolean {
    return this.isCppOptional || this.wrappingType.needsSwiftConversion
  }
  fromSwift(value: string): string {
    if (this.isCppOptional) {
      const cppOptional = this.getCode('swift', { context: 'value' })
      return `${value}.map { ${cppOptional}(${this.wrappingType.fromSwift('$0')}) } ?? ${cppOptional}()`
    }
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.wrappingType.fromSwift('$0')} }`
    }
    return value
  }
  toSwift(value: string): string {
    let optional: string
    if (this.isCppOptional) {
      optional = `${value}.value`
    } else {
      optional = value
    }
    if (this.wrappingType.needsSwiftConversion) {
      return `${optional}.map { ${this.wrappingType.toSwift('$0')} }`
    }
    return optional
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    switch (language) {
      case 'c++': {
        const wrapping = this.wrappingType.getCode(language, {
          ...options,
          context: 'type-argument',
        })
        const optional = this.isCppOptional ? 'std::optional' : 'swift::Optional'
        const type = `${optional}<${wrapping}>`
        return options.context === 'parameter' ? `const ${type}&` : type
      }
      case 'swift':
        if (this.isCppOptional) {
          return `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.cppOptionalAlias}`
        }
        break
    }
    return super.getCode(language, options)
  }

  override getExtraFiles(): SourceFile[] {
    return this.wrappingType.getExtraFiles()
  }

  get requiredCppHelpers(): CppHelper[] {
    const helpers = [...this.wrappingType.requiredCppHelpers]
    if (this.isCppOptional) {
      const optionalType = this.getCode('c++', { context: 'value' })
      helpers.push({
        header: {
          code: `using ${this.cppOptionalAlias} = ${optionalType};`,
          requiredImports: this.getRequiredImports('c++', 'declaration'),
        },
      })
    }
    return helpers
  }

  override getRequiredImports(
    language: Language,
    context: 'declaration' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports = this.wrappingType.getRequiredImports(language, context)
    switch (language) {
      case 'c++':
        if (this.isCppOptional) {
          imports.push({
            language,
            declaration: { name: 'optional', space: 'system' },
          })
        } else if (context === 'implementation') {
          imports.push({
            language,
            declaration: {
              name: 'NitroModulesSwiftBridge/JSIConverter+SwiftOptional.hpp',
              space: 'system',
            },
          })
        }
        break
      case 'swift':
        if (this.isCppOptional) {
          // Swift names the std::optional through the bridge alias.
          imports.push({
            language,
            name: `${NitroConfig.current.getIosModuleName()}AppleCxx`,
            access: 'public',
          })
        }
        break
    }
    return imports
  }
}
