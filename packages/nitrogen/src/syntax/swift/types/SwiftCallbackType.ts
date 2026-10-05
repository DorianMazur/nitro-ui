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
import { SwiftNamedType } from './SwiftNamedType.js'
import { SwiftPromiseType } from './SwiftPromiseType.js'
import { SwiftBorrowedPointerType } from './SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from './SwiftOutPointerType.js'

export class SwiftCallbackType extends CallbackType implements SwiftType {
  override readonly returnType: SwiftType
  override readonly parameters: SwiftNamedType[]
  readonly asyncResult: SwiftPromiseType
  readonly parameterPointers: (SwiftBorrowedPointerType | undefined)[]
  readonly resultPointer: SwiftOutPointerType | undefined

  constructor(readonly type: CallbackType) {
    const asyncResult = new SwiftPromiseType(new PromiseType(type.returnType))
    const returnType = asyncResult.resultingType
    const parameters = type.parameters.map(
      (p, index) => new SwiftNamedType(`param${index}`, wrapSwiftType(p))
    )
    super(returnType, parameters)
    this.returnType = returnType
    this.parameters = parameters
    this.asyncResult = asyncResult
    this.parameterPointers = parameters.map((p) =>
      p.canImportFromCpp ? undefined : new SwiftBorrowedPointerType(p)
    )
    this.resultPointer = returnType.canImportFromCpp
      ? undefined
      : new SwiftOutPointerType(returnType)
  }

  override get specializationName(): string {
    return (
      'Callback_' +
      [this.returnType, ...this.parameters]
        .map((t) => escapeCppName(t.getCode('c++')))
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
      ...createSwiftCallbackBridge(this),
    ]
  }

  get requiredCppHelpers(): CppHelper[] {
    return [
      ...this.parameters.flatMap((p) => p.requiredCppHelpers),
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
      ...this.parameters.flatMap((p) => p.getRequiredImports('c++', context)),
      {
        language: 'c++',
        name: 'NitroModulesCxx/Callback.hpp',
        space: 'system',
      },
    ]
  }
  get needsResultPointer(): boolean {
    return this.resultPointer != null
  }
  get needsAdapter(): boolean {
    return (
      this.needsResultPointer ||
      this.parameters.some((p) => !p.canImportFromCpp)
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

    const returnType = this.returnType.getCode('c++')
    const parameters = this.parameters.map((p) => {
      const type = p.getCode('c++')
      return `${p.canBePassedByReference ? `const ${type}&` : type} ${p.escapedName}`
    })
    const adapterParameters = this.parameters.map((p, i) => {
      const pointer = this.parameterPointers[i]
      return pointer != null
        ? `${pointer.getCode('c++')} NON_NULL ${p.escapedName}`
        : parameters[i]!
    })
    // Swift storage and its exported C++ wrapper have different layouts.
    const argumentsCpp = this.parameters.map(
      (p, i) =>
        this.parameterPointers[i]?.copyValue(p.escapedName, 'c++') ??
        p.escapedName
    )
    const callParameters = [`const ${alias}& callback`, ...adapterParameters]
    const invocation = `callback.callSync(${argumentsCpp.join(', ')})`
    const imports = this.getRequiredImports('c++', 'implementation')
    let syncSignature: string
    let syncBody: string
    if (this.resultPointer != null) {
      syncSignature = `void callSync_${alias}(${[...callParameters, `${this.resultPointer.getCode('c++')} NON_NULL result`].join(', ')})`
      syncBody = `${this.resultPointer.initialize('result', invocation, 'c++')};`
    } else {
      syncSignature = `${returnType} callSync_${alias}(${callParameters.join(', ')})`
      syncBody = `return ${invocation};`
    }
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

    const closureParameters =
      this.resultPointer != null
        ? [
            `${this.resultPointer.getCode('c++')} NON_NULL`,
            ...adapterParameters,
          ]
        : adapterParameters
    const closureArguments = this.needsResultPointer
      ? ['result', ...this.parameters.map((p) => p.escapedName)]
      : this.parameters.map((p) => p.escapedName)
    const closureReturnType = this.needsResultPointer ? 'void' : returnType
    const closureInvocation = `closure(${closureArguments.join(', ')})`
    const isVoid = this.returnType.kind === 'void'
    let body =
      !isVoid && !this.needsResultPointer
        ? `result.emplace(${closureInvocation});`
        : `${closureInvocation};`
    const borrowedParameters = this.parameters.map((parameter, index) => ({
      parameter,
      pointer: this.parameterPointers[index],
    }))
    for (const { parameter, pointer } of borrowedParameters.toReversed()) {
      if (pointer == null) continue
      const consumer = `
[&](${pointer.getCode('c++')} ${parameter.escapedName}) {
  ${indent(body, '  ')}
}
`.trim()
      body = `${pointer.withCppPointer(parameter.escapedName, consumer)};`
    }
    if (this.resultPointer != null) {
      const initializer = `
[&](${this.resultPointer.getCode('c++')} result) {
  ${indent(body, '  ')}
}
`.trim()
      body = `return ${this.resultPointer.withCppStorage(initializer)};`
    } else if (!isVoid) {
      body = `
std::optional<${returnType}> result;
${body}
return std::move(result).value();
`.trim()
    }
    const signature = `${alias} create_${alias}(std::function<${closureReturnType}(${closureParameters.join(', ')})> closure)`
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
