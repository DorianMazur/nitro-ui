import type { CppHelper } from '../../c++/CppHelper.js'
import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import { PromiseType } from '../../types/PromiseType.js'
import { createSwiftPromiseBridge } from '../SwiftPromise.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'
import { SwiftBorrowedPointerType } from './SwiftBorrowedPointerType.js'

export class SwiftPromiseType extends PromiseType implements SwiftType {
  override readonly resultingType: SwiftType
  readonly resultPointer: SwiftBorrowedPointerType | undefined

  constructor(readonly type: PromiseType) {
    const resultingType = wrapSwiftType(type.resultingType)
    super(resultingType)
    this.resultingType = resultingType
    this.resultPointer = resultingType.canImportFromCpp
      ? undefined
      : new SwiftBorrowedPointerType(resultingType)
  }

  override get specializationName(): string {
    return `Promise_${escapeCppName(this.resultingType.getCode('c++'))}`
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

  override getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return `Promise<${this.resultingType.getCode('c++')}>`
      case 'swift':
        return `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.specializationName}`
      default:
        return super.getCode(language)
    }
  }

  override getExtraFiles(): SourceFile[] {
    return [
      ...this.resultingType.getExtraFiles(),
      ...createSwiftPromiseBridge(this),
    ]
  }

  get requiredCppHelpers(): CppHelper[] {
    return [
      ...this.resultingType.requiredCppHelpers,
      ...this.createCppHelpers(),
    ]
  }

  override getRequiredImports(
    language: Language,
    context: 'header' | 'implementation' = 'implementation'
  ): SourceImport[] {
    if (language !== 'c++') return super.getRequiredImports(language)
    return [
      ...this.resultingType.getRequiredImports('c++', context),
      {
        language: 'c++',
        name: 'NitroModulesCxx/Promise.hpp',
        space: 'system',
      },
    ]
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
    const pointer = this.resultPointer
    if (pointer == null) return helpers

    const imports = this.getRequiredImports('c++', 'implementation')
    const createSignature = `${alias} create_${alias}()`
    const rejectSignature = `void reject_${alias}(const ${alias}& promise, std::exception_ptr error)`
    const rejectedSignature = `void listenRejected_${alias}(const ${alias}& promise, std::function<void(const std::exception_ptr&)> listener)`
    const resolveSignature = `void resolve_${alias}(const ${alias}& promise, ${pointer.getCode('c++')} NON_NULL value)`
    const listenSignature = `void listen_${alias}(const ${alias}& promise, std::function<void(${pointer.getCode('c++')} NON_NULL)> listener)`
    const payload = this.resultingType.getCode('c++')
    helpers.push(
      {
        header: { code: `${createSignature};`, requiredImports: [] },
        implementation: {
          code: `${createSignature} { return ${alias}::pending(); }`,
          requiredImports: imports,
        },
      },
      {
        header: { code: `${rejectSignature};`, requiredImports: [] },
        implementation: {
          code: `${rejectSignature} { promise.reject(std::move(error)); }`,
          requiredImports: imports,
        },
      },
      {
        header: { code: `${rejectedSignature};`, requiredImports: [] },
        implementation: {
          code: `${rejectedSignature} { promise.addOnRejectedListener(std::move(listener)); }`,
          requiredImports: imports,
        },
      },
      {
        header: { code: `${resolveSignature};`, requiredImports: [] },
        implementation: {
          code: `
${resolveSignature} {
  promise.resolve(${pointer.copyValue('value', 'c++')});
}
`.trim(),
          requiredImports: imports,
        },
      },
      {
        header: { code: `${listenSignature};`, requiredImports: [] },
        implementation: {
          code: `
${listenSignature} {
  promise.addOnResolvedListener([listener = std::move(listener)](const ${payload}& value) {
    ${pointer.withCppPointer('value', 'listener')};
  });
}
`.trim(),
          requiredImports: imports,
        },
      }
    )
    return helpers
  }
}
