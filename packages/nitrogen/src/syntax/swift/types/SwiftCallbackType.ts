import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import {
  CallbackType,
  type GetCallbackCodeOptions,
} from '../../types/CallbackType.js'
import { PromiseType } from '../../types/PromiseType.js'
import { createSwiftCallbackBridge } from '../SwiftCallback.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftNamedType } from './SwiftNamedType.js'
import { SwiftPromiseType } from './SwiftPromiseType.js'

export class SwiftCallbackType extends CallbackType implements SwiftType {
  override readonly returnType: SwiftType
  override readonly parameters: SwiftNamedType[]
  readonly asyncResult: SwiftPromiseType

  constructor(readonly type: CallbackType) {
    const returnType = wrapSwiftType(type.returnType)
    const parameters = type.parameters.map(
      (p) => new SwiftNamedType(p.name, wrapSwiftType(p))
    )
    super(returnType, parameters)
    this.returnType = returnType
    this.parameters = parameters
    this.asyncResult = new SwiftPromiseType(new PromiseType(type.returnType))
  }

  override get specializationName(): string {
    return (
      'Callback_' +
      [this.returnType, ...this.parameters]
        .map((t) => escapeCppName(t.getCode('c++')))
        .join('_')
    )
  }
  readonly canImportFromCpp = true
  toSwift(value: string): string {
    return value
  }

  get needsSwiftConversion(): boolean {
    return true
  }

  override getCode(
    language: Language,
    options?: GetCallbackCodeOptions
  ): string {
    switch (language) {
      case 'c++': {
        const parameters = this.parameters.map((p) => {
          const cppParameterType = p.getCode('c++', options)
          if (p.canBePassedByReference) return `const ${cppParameterType}&`
          return cppParameterType
        })
        return `Callback<${this.returnType.getCode('c++')}(${parameters.join(', ')})>`
      }
      case 'swift':
        return `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.specializationName}`
      default:
        return super.getCode(language, options)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.parameters.flatMap((p) => p.getExtraFiles()),
      ...this.asyncResult.getExtraFiles(),
      ...createSwiftCallbackBridge(this).sourceFiles,
    ]
  }
  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }

  get requiredForwardDeclarations(): string[] {
    return [
      ...this.returnType.requiredForwardDeclarations,
      ...this.parameters.flatMap((p) => p.requiredForwardDeclarations),
    ]
  }
  get requiredDeclarationIncludes(): SourceImport[] {
    return [
      ...this.returnType.requiredDeclarationIncludes,
      ...this.parameters.flatMap((p) => p.requiredDeclarationIncludes),
      {
        name: 'NitroModulesCxx/Callback.hpp',
        language: 'c++',
        space: 'system',
      },
    ]
  }
  get requiredImplementationIncludes(): SourceImport[] {
    return [
      ...this.returnType.requiredImplementationIncludes,
      ...this.parameters.flatMap((p) => p.requiredImplementationIncludes),
    ]
  }

  override getRequiredImports(language: Language): SourceImport[] {
    switch (language) {
      case 'c++':
        return [
          ...this.requiredDeclarationIncludes,
          ...this.requiredImplementationIncludes,
        ]
      default:
        return super.getRequiredImports(language)
    }
  }
}
