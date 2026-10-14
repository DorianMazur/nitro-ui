import type { CppHelper } from '../../c++/CppHelper.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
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

  get canExportToCpp(): boolean {
    return this.itemType.canExportToCpp
  }
  get isReferenceType(): boolean {
    return false
  }
  get hasExportedSwiftMetadata(): boolean {
    return this.itemType.hasExportedSwiftMetadata
  }

  /**
   * C++ cannot create a `swift::Array` of a type without exported Swift metadata,
   * so such arrays cross the boundary as `std::vector`.
   */
  get isCppVector(): boolean {
    return !this.itemType.hasExportedSwiftMetadata
  }
  /** The bridge alias that lets Swift name the `std::vector` specialization. */
  get cppVectorAlias(): string {
    return escapeCppName(this.getCode('c++', { context: 'type-argument' }))
  }

  get canImportFromCpp(): boolean {
    // Swift imports std::vector, but not swift::Array.
    return this.isCppVector
  }
  get requiresExplicitSwiftTarget(): boolean {
    return this.itemType.requiresExplicitSwiftTarget
  }
  get needsSwiftConversion(): boolean {
    return this.isCppVector || this.itemType.needsSwiftConversion
  }
  fromSwift(value: string): string {
    if (this.isCppVector) {
      const cppVector = this.getCode('swift', { context: 'value' })
      if (this.itemType.needsSwiftConversion) {
        return `${cppVector}(${value}.lazy.map { ${this.itemType.fromSwift('$0')} })`
      }
      return `${cppVector}(${value})`
    }
    if (this.needsSwiftConversion) {
      return `${value}.map { ${this.itemType.fromSwift('$0')} }`
    }
    return value
  }
  toSwift(value: string): string {
    if (this.itemType.needsSwiftConversion) {
      return `${value}.map { ${this.itemType.toSwift('$0')} }`
    }
    if (this.isCppVector) {
      return `Array(${value})`
    }
    return value
  }

  override getCode(language: Language, options: GetCodeOptions): string {
    const itemCode = this.itemType.getCode(language, {
      ...options,
      context: 'type-argument',
    })
    switch (language) {
      case 'c++': {
        const array = this.isCppVector ? 'std::vector' : 'swift::Array'
        const type = `${array}<${itemCode}>`
        return options.context === 'parameter' ? `const ${type}&` : type
      }
      case 'swift':
        if (this.isCppVector) {
          return `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.cppVectorAlias}`
        }
        return `[${itemCode}]`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return this.itemType.getExtraFiles()
  }

  get requiredCppHelpers(): CppHelper[] {
    const helpers = [...this.itemType.requiredCppHelpers]
    if (this.isCppVector) {
      const vectorType = this.getCode('c++', { context: 'value' })
      helpers.push({
        header: {
          code: `using ${this.cppVectorAlias} = ${vectorType};`,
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
    const imports = this.itemType.getRequiredImports(language, context)
    switch (language) {
      case 'c++':
        if (this.isCppVector) {
          imports.push({
            language,
            declaration: { name: 'vector', space: 'system' },
          })
        } else if (context === 'implementation') {
          imports.push({
            language,
            declaration: {
              name: 'NitroModulesSwiftBridge/JSIConverter+SwiftArray.hpp',
              space: 'system',
            },
          })
        }
        break
      case 'swift':
        if (this.isCppVector) {
          // Swift names the std::vector through the bridge alias.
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
