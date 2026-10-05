import type { Language } from '../../../getPlatformSpecs.js'
import type { CppHelper } from '../../c++/CppHelper.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { GetCodeOptions, Type, TypeKind } from '../../types/Type.js'
import type { SwiftType } from './SwiftType.js'

/** A value's representation at a Swift/C++ call boundary. */
export class SwiftCallType implements Type {
  /** The bridged value, before choosing a pointer-based calling convention. */
  constructor(readonly valueType: SwiftType) {}

  get kind(): TypeKind {
    return this.valueType.kind
  }
  get canBePassedByReference(): boolean {
    return this.valueType.canBePassedByReference
  }
  get isEquatable(): boolean {
    return this.valueType.isEquatable
  }
  get needsAdapter(): boolean {
    return false
  }
  get needsScope(): boolean {
    return false
  }
  /** The value returned in the ABI signature; output storage returns Void. */
  get returnType(): SwiftType {
    return this.valueType
  }
  /** The C++ result after callCpp recovers any output storage. */
  get cppResultType(): SwiftType {
    return this.valueType
  }
  get requiredCppHelpers(): CppHelper[] {
    return this.valueType.requiredCppHelpers
  }

  getCode(language: Language, options?: GetCodeOptions): string {
    return this.valueType.getCode(language, options)
  }
  getExtraFiles(): SourceFile[] {
    return this.valueType.getExtraFiles()
  }
  getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    return this.valueType.getRequiredImports(language, context)
  }

  getParameterCode(
    language: 'swift' | 'c++',
    name: string,
    _closure = false
  ): string {
    const type = this.getCode(language)
    switch (language) {
      case 'swift':
        return `${name}: ${type}`
      case 'c++':
        return `${this.canBePassedByReference ? `const ${type}&` : type} ${name}`.trim()
    }
  }
  getExtraParameters(
    _language: 'swift' | 'c++',
    _name: string,
    _closure = false
  ): string[] {
    return []
  }

  toSwift(value: string, _closure = false): string {
    return this.valueType.toSwift(value)
  }
  toCpp(value: string): string {
    return value
  }
  protected convertFromSwift(value: string): string {
    return this.valueType.fromSwift(value)
  }

  withSwiftArgument(
    value: string,
    _name: string,
    _returnType: string,
    body: (argument: string) => string
  ): string {
    return body(this.convertFromSwift(value))
  }
  withCppArgument(
    value: string,
    _name: string,
    body: (argument: string) => string,
    _onError?: string
  ): string {
    return body(value)
  }

  callSwift(
    _returnType: string,
    invoke: (extraArguments: string[]) => string
  ): string {
    return `return ${this.toSwift(invoke([]))}`
  }
  callCpp(invoke: (extraArguments: string[]) => string): string {
    return invoke([])
  }

  returnCpp(value: string, _outName: string): string {
    return `return ${value};`
  }
  returnSwift(value: string, _outName: string, result?: string): string {
    if (this.valueType.kind === 'void') {
      if (result == null) return value
      return `
${value}
return ${result}.withValue()
`.trim()
    }
    const converted = this.convertFromSwift('value')
    return `
let value = ${value}
return ${result != null ? `${result}.withValue(${converted})` : converted}
`.trim()
  }

  /** Collects a callback result outside any borrowed argument scopes. */
  withCppResult(
    body: (extraArguments: string[], store: (value: string) => string) => string
  ): string {
    if (this.valueType.kind === 'void') return body([], (value) => `${value};`)
    return `
std::optional<${this.valueType.getCode('c++')}> result;
${body([], (value) => `result.emplace(${this.toCpp(value)});`)}
return std::move(result).value();
`.trim()
  }
}
