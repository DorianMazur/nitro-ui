import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCallbackCodeOptions } from '../../types/CallbackType.js'
import { createSwiftInlineCallbackBridge } from '../SwiftInlineCallback.js'
import { SwiftCallbackType } from './SwiftCallbackType.js'

/** The borrowed representation of a direct method callback parameter. */
export class SwiftInlineCallbackType extends SwiftCallbackType {
  get escapedType(): SwiftCallbackType {
    return new SwiftCallbackType(this.type)
  }

  override get specializationName(): string {
    return `Inline${super.specializationName}`
  }

  override getCode(
    language: Language,
    options?: GetCallbackCodeOptions
  ): string {
    const code = super.getCode(language, options)
    if (language === 'c++') return `Inline${code}`
    if (language === 'swift' && options?.context === 'parameter')
      return `borrowing ${code}`
    return code
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.escapedType.getExtraFiles(),
      ...createSwiftInlineCallbackBridge(this),
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    const imports = super.getRequiredImports(language, context)
    if (language === 'c++')
      imports.push({
        language,
        name: 'NitroModulesCxx/InlineCallback.hpp',
        space: 'system',
      })
    return imports
  }

  override get requiredCppHelpers(): CppHelper[] {
    const alias = this.specializationName
    const escaped = this.escapedType
    const imports = this.getRequiredImports('c++', 'implementation')
    const helpers: CppHelper[] = [
      ...escaped.requiredCppHelpers,
      {
        header: {
          code: `using ${alias} = ${this.getCode('c++')};`,
          requiredImports: this.getRequiredImports('c++', 'header'),
        },
      },
    ]
    if (!this.needsAdapter) return helpers

    const parameters = this.parameters.map((p) => {
      const type = p.getCode('c++')
      if (!p.canImportFromCpp) return `const void* NON_NULL ${p.escapedName}`
      return `${p.canBePassedByReference ? `const ${type}&` : type} ${p.escapedName}`
    })
    const args = this.parameters.map((p) =>
      p.canImportFromCpp
        ? p.escapedName
        : `NitroModulesAppleSwift::copySwiftValue<${p.getCode('c++')}>(${p.escapedName})`
    )
    const callParameters = [`const ${alias}& callback`, ...parameters]
    const invocation = `callback.call(${args.join(', ')})`
    const returnType = this.returnType.getCode('c++')
    if (this.needsResultPointer) callParameters.push('void* NON_NULL result')
    const signature = `${this.needsResultPointer ? 'void' : returnType} call_${alias}(${callParameters.join(', ')})`
    const body = this.needsResultPointer
      ? `NitroModulesAppleSwift::initializeSwiftValue(result, ${invocation});`
      : `return ${invocation};`
    helpers.push({
      header: { code: `${signature};`, requiredImports: [] },
      implementation: {
        code: `${signature} {\n  ${body}\n}`,
        requiredImports: imports,
      },
    })
    return helpers
  }
}
