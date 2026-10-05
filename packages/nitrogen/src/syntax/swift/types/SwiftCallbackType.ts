import { indent } from '../../../utils.js'
import type { CppHelper } from '../../c++/CppHelper.js'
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
import { NamedWrappingType } from '../../types/NamedWrappingType.js'
import { SwiftCallType } from './SwiftCallType.js'
import { withCppArguments } from '../SwiftArguments.js'
import { SwiftPromiseType } from './SwiftPromiseType.js'
import { SwiftBorrowedPointerType } from './SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from './SwiftOutPointerType.js'

export class SwiftCallbackType extends CallbackType implements SwiftType {
  override readonly returnType: SwiftCallType
  override readonly parameters: NamedWrappingType<SwiftCallType>[]
  readonly asyncResult: SwiftPromiseType

  constructor(readonly type: CallbackType) {
    const asyncResult = new SwiftPromiseType(new PromiseType(type.returnType))
    const valueType = asyncResult.resultingType.valueType
    const returnType = valueType.canImportFromCpp
      ? new SwiftCallType(valueType)
      : new SwiftOutPointerType(valueType)
    const parameters = type.parameters.map((p, index) => {
      const value = wrapSwiftType(p)
      const parameter = value.canImportFromCpp
        ? new SwiftCallType(value)
        : new SwiftBorrowedPointerType(value)
      return new NamedWrappingType(`param${index}`, parameter)
    })
    super(returnType, parameters)
    this.returnType = returnType
    this.parameters = parameters
    this.asyncResult = asyncResult
  }

  override get specializationName(): string {
    return (
      'Callback_' +
      [this.returnType, ...this.parameters.map((p) => p.type)]
        .map((t) => escapeCppName(t.valueType.getCode('c++')))
        .join('_')
    )
  }
  get canExportToCpp(): boolean {
    return true
  }
  get isReferenceType(): boolean {
    return false
  }

  readonly canImportFromCpp = true

  get needsSwiftConversion(): boolean {
    return true
  }
  toSwift(value: string): string {
    return value
  }
  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }

  override getCode(
    language: Language,
    options?: GetCallbackCodeOptions
  ): string {
    switch (language) {
      case 'c++': {
        const parameters = this.parameters.map((p) => {
          const cppParameterType = p.type.valueType.getCode('c++', options)
          if (p.type.valueType.canBePassedByReference)
            return `const ${cppParameterType}&`
          return cppParameterType
        })
        return `Callback<${this.returnType.valueType.getCode('c++')}(${parameters.join(', ')})>`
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
      ...createSwiftCallbackBridge(this),
    ]
  }

  get requiredCppHelpers(): CppHelper[] {
    return [
      ...this.parameters.flatMap((p) => p.type.requiredCppHelpers),
      ...this.asyncResult.requiredCppHelpers,
      ...this.createCppHelpers(),
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    return [
      ...this.returnType.getRequiredImports('c++', context),
      ...this.parameters.flatMap((p) =>
        p.type.getRequiredImports('c++', context)
      ),
      {
        language: 'c++',
        name: 'NitroModulesCxx/Callback.hpp',
        space: 'system',
      },
    ]
  }
  get needsAdapter(): boolean {
    return (
      this.returnType.needsAdapter ||
      this.parameters.some((p) => p.type.needsAdapter)
    )
  }

  private createCppHelpers(): CppHelper[] {
    const alias = this.specializationName
    const helpers: CppHelper[] = [
      {
        header: {
          code: `using ${alias} = ${this.getCode('c++')};`,
          requiredImports: this.getRequiredImports('c++', 'header'),
        },
      },
    ]
    if (!this.needsAdapter) return helpers

    const returnType = this.returnType.valueType.getCode('c++')
    const parameters = this.parameters.map((p) => {
      const type = p.type.valueType
      const code = type.getCode('c++')
      return `${type.canBePassedByReference ? `const ${code}&` : code} ${p.escapedName}`
    })
    const adapterParameters = this.parameters.map((p) =>
      p.type.getParameterCode('c++', p.escapedName)
    )
    const argumentsCpp = this.parameters.map((p) => p.type.toCpp(p.escapedName))
    const callParameters = [`const ${alias}& callback`, ...adapterParameters]
    const invocation = `callback.callSync(${argumentsCpp.join(', ')})`
    const imports = this.getRequiredImports('c++', 'implementation')
    const syncParameters = [
      ...callParameters,
      ...this.returnType.getExtraParameters('c++', 'result'),
    ]
    const syncSignature = `${this.returnType.returnType.getCode('c++')} callSync_${alias}(${syncParameters.join(', ')})`
    const syncBody = this.returnType.returnCpp(invocation, 'result')
    const asyncSignature = `Promise<${returnType}> callAsync_${alias}(${callParameters.join(', ')})`
    const forgetSignature = `void callAndForget_${alias}(${callParameters.join(', ')})`
    helpers.push(
      {
        header: { code: `${syncSignature};`, requiredImports: [] },
        implementation: {
          code: `
${syncSignature} {
  ${indent(syncBody, '  ')}
}
`.trim(),
          requiredImports: imports,
        },
      },
      {
        header: { code: `${asyncSignature};`, requiredImports: [] },
        implementation: {
          code: `
${asyncSignature} {
  return callback.callAsync(${argumentsCpp.join(', ')});
}
`.trim(),
          requiredImports: imports,
        },
      },
      {
        header: { code: `${forgetSignature};`, requiredImports: [] },
        implementation: {
          code: `
${forgetSignature} {
  callback.callAndForget(${argumentsCpp.join(', ')});
}
`.trim(),
          requiredImports: imports,
        },
      }
    )

    const closureParameters = [
      ...this.returnType.getExtraParameters('c++', ''),
      ...adapterParameters,
    ]
    const arguments_ = this.parameters.map((p) => ({
      type: p.type,
      name: p.escapedName,
      value: p.escapedName,
    }))
    const body = this.returnType.withCppResult((extraArguments, store) =>
      withCppArguments(arguments_, (args) =>
        store(`closure(${[...extraArguments, ...args].join(', ')})`)
      )
    )
    const signature = `${alias} create_${alias}(std::function<${this.returnType.returnType.getCode('c++')}(${closureParameters.join(', ')})> closure)`
    helpers.push({
      header: { code: `${signature};`, requiredImports: [] },
      implementation: {
        code: `
${signature} {
  return ${alias}::make([closure = std::move(closure)](${parameters.join(', ')}) -> ${returnType} {
    ${indent(body, '    ')}
  });
}
`.trim(),
        requiredImports: [
          ...imports,
          { language: 'c++', name: 'optional', space: 'system' },
        ],
      },
    })
    return helpers
  }
}
