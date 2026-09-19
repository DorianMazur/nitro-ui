import type { Language } from '../../getPlatformSpecs.js'
import { toReferenceType } from '../helpers.js'
import { getTypeSpecializationName } from '../getTypeSpecializationName.js'
import { type SourceFile, type SourceImport } from '../SourceFile.js'
import { PromiseType } from './PromiseType.js'
import type { GetCodeOptions, NamedType, Type, TypeKind } from './Type.js'

export interface GetFunctionCodeOptions extends GetCodeOptions {
  includeNameInfo?: boolean
}

export class FunctionType implements Type {
  // The value returned by the JS function, before an async native call wraps it in a Promise.
  readonly callbackReturnType: Type
  // The return type exposed by the generated Swift/Kotlin closure.
  readonly returnType: Type
  readonly parameters: NamedType[]
  readonly isSync: boolean

  constructor(returnType: Type, parameters: NamedType[], isSync = false) {
    this.callbackReturnType = returnType
    if (returnType.kind === 'void' || isSync) {
      // Sync callbacks return directly; async void callbacks discard the result.
      this.returnType = returnType
    } else {
      // non-void callbacks are async and need to be awaited to get the result from JS.
      this.returnType = new PromiseType(returnType)
    }
    this.parameters = parameters
    this.isSync = isSync
  }

  get specializationName(): string {
    return (
      (this.isSync ? 'SyncFunc_' : 'Func_') +
      [this.returnType, ...this.parameters]
        .map(getTypeSpecializationName)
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
    // Copying a JSCallback retains its implementation and marks it as escaped.
    return true
  }

  get kind(): TypeKind {
    return 'function'
  }
  get isEquatable(): boolean {
    return false
  }

  get cppCallMethod(): 'callSync' | 'callAsync' | 'callAsyncAndForget' {
    if (this.isSync) return 'callSync'
    return this.returnType.kind === 'void' ? 'callAsyncAndForget' : 'callAsync'
  }

  get cppFactoryMethod(): 'make' | 'makeAsync' {
    return this.isSync || this.returnType.kind === 'void' ? 'make' : 'makeAsync'
  }

  getCode(language: Language, options: GetFunctionCodeOptions = {}): string {
    const includeNameInfo = options.includeNameInfo ?? true
    switch (language) {
      case 'c++': {
        const params = this.parameters
          .map((p) => {
            const type = p.getCode('c++', options)
            const code = p.canBePassedByReference ? toReferenceType(type) : type
            if (includeNameInfo) return `${code} /* ${p.name} */`
            else return code
          })
          .join(', ')
        const returnType = this.callbackReturnType.getCode(language, options)
        return `JSCallback<${returnType}(${params})>`
      }
      case 'swift': {
        const params = this.parameters
          .map((p) => {
            if (includeNameInfo)
              return `_ ${p.escapedName}: ${p.getCode(language, options)}`
            else return p.getCode(language, options)
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, options)
        return `(${params}) -> ${returnType}`
      }
      case 'kotlin': {
        const params = this.parameters
          .map((p) => {
            if (includeNameInfo)
              return `${p.escapedName}: ${p.getCode(language, options)}`
            else return p.getCode(language, options)
          })
          .join(', ')
        const returnType = this.returnType.getCode(language, options)
        return `(${params}) -> ${returnType}`
      }
      default:
        throw new Error(
          `Language ${language} is not yet supported for FunctionType!`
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
        name: 'NitroModulesCxx/JSCallback.hpp',
        space: 'system',
      })
    }
    return imports
  }
}
