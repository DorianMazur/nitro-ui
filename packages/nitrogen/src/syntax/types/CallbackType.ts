import type { Language } from '../../getPlatformSpecs.js'
import { escapeCppName, toReferenceType } from '../helpers.js'
import { type SourceFile, type SourceImport } from '../SourceFile.js'
import type { GetCodeOptions, NamedType, Type, TypeKind } from './Type.js'

export interface GetCallbackCodeOptions extends GetCodeOptions {
  includeNameInfo?: boolean
}

export class CallbackType implements Type {
  readonly returnType: Type
  readonly parameters: NamedType[]

  constructor(returnType: Type, parameters: NamedType[]) {
    this.returnType = returnType
    this.parameters = parameters
  }

  get specializationName(): string {
    return (
      'Callback_' +
      [this.returnType, ...this.parameters]
        .map((p) => escapeCppName(p.getCode('c++')))
        .join('_')
    )
  }

  get jsName(): string {
    const paramsJs = this.parameters
      .map((p) => `${p.name}: ${p.kind}`)
      .join(', ')
    const returnType = this.returnType.getCode('c++')
    return `(${paramsJs}) => ${returnType}`
  }

  get canBePassedByReference(): boolean {
    // It's a Callback<..>, heavy to copy.
    return true
  }

  get kind(): TypeKind {
    return 'callback'
  }
  get isEquatable(): boolean {
    return false
  }

  getCode(language: Language, options: GetCallbackCodeOptions = {}): string {
    const includeNameInfo = options.includeNameInfo ?? true
    const nestedOptions: GetCallbackCodeOptions = {
      ...options,
      context: 'type-argument',
    }
    switch (language) {
      case 'c++': {
        const params = this.parameters
          .map((p) => {
            const type = p.getCode('c++', nestedOptions)
            const code = p.canBePassedByReference ? toReferenceType(type) : type
            if (includeNameInfo) return `${code} /* ${p.name} */`
            else return code
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, nestedOptions)
        return `Callback<${returnType}(${params})>`
      }
      case 'swift': {
        const params = this.parameters
          .map((p) => {
            if (includeNameInfo)
              return `/* ${p.escapedName} */ ${p.getCode(language, nestedOptions)}`
            else return p.getCode(language, nestedOptions)
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, nestedOptions)
        if (options.context === 'parameter') {
          return `borrowing some InlineCallback<(${params}), ${returnType}> & ~Copyable & ~Escapable`
        }
        return `any Callback<(${params}), ${returnType}>`
      }
      case 'kotlin': {
        const params = this.parameters
          .map((p) => {
            if (includeNameInfo)
              return `${p.escapedName}: ${p.getCode(language, nestedOptions)}`
            else return p.getCode(language, nestedOptions)
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, nestedOptions)
        return `(${params}) -> ${returnType}`
      }
      default:
        throw new Error(
          `Language ${language} is not yet supported for CallbackType!`
        )
    }
  }
  getExtraFiles(): SourceFile[] {
    return [
      ...this.returnType.getExtraFiles(),
      ...this.parameters.flatMap((p) => p.getExtraFiles()),
    ]
  }
  getRequiredImports(language: Language): SourceImport[] {
    const imports: SourceImport[] = [
      ...this.returnType.getRequiredImports(language),
      ...this.parameters.flatMap((p) => p.getRequiredImports(language)),
    ]
    if (language === 'c++') {
      imports.push({
        language: 'c++',
        name: 'NitroModulesCxx/Callback.hpp',
        space: 'system',
      })
      imports.push({
        language: 'c++',
        name: 'functional',
        space: 'system',
      })
    }
    return imports
  }
}
