import type { BridgedType } from '../BridgedType.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import { EnumType } from '../types/EnumType.js'
import { CallbackType } from '../types/CallbackType.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { PromiseType } from '../types/PromiseType.js'
import { RecordType } from '../types/RecordType.js'
import { StructType } from '../types/StructType.js'
import type { Type } from '../types/Type.js'
import { VariantType } from '../types/VariantType.js'
import { getReferencedTypes } from '../getReferencedTypes.js'
import {
  createSwiftCxxHelpers,
  type SwiftCxxHelper,
} from './SwiftCxxTypeHelper.js'
import { createSwiftEnumBridge } from './SwiftEnum.js'
import { createSwiftStructBridge } from './SwiftStruct.js'
import { createSwiftVariant } from './SwiftVariant.js'
import { createSwiftCallbackBridge } from './SwiftCallback.js'
import type { Language } from '../../getPlatformSpecs.js'
import { createSwiftPromiseBridge } from './SwiftPromise.js'
import { createSwiftRecordBridge } from './SwiftRecord.js'
import { wrapSwiftType } from './wrapSwiftType.js'

// TODO: Remove enum bridge once Swift fixes bidirectional enums crashing the `-Swift.h` header.

export class SwiftCxxBridgedType implements BridgedType<'swift', 'c++'> {
  readonly type: Type
  private readonly isBridgingToDirectCppTarget: boolean

  constructor(type: Type, isBridgingToDirectCppTarget: boolean = false) {
    this.type = type
    this.isBridgingToDirectCppTarget = isBridgingToDirectCppTarget
  }

  get hasType(): boolean {
    return this.type.kind !== 'void'
  }

  get canBePassedByReference(): boolean {
    return this.type.canBePassedByReference
  }

  get needsSpecialHandling(): boolean {
    switch (this.type.kind) {
      case 'enum':
        // Enums cannot be referenced from C++ <-> Swift bi-directionally,
        // so we just pass the underlying raw value (int32), and cast from Int <-> Enum.
        if (this.isBridgingToDirectCppTarget) {
          // ...unless we bridge directly to a C++ target. Then we don't need special conversion.
          return false
        }
        return true
      case 'hybrid-object':
        // Swift HybridObjects need to be wrapped in our own *Cxx Swift classes.
        // We wrap/unwrap them if needed.
        return true
      case 'optional':
        // swift::Optional<T> <> std::optional<T>
        return true
      case 'null':
        // NullType <> nitro::null
        return true
      case 'string':
        // swift::String <> std::string
        return true
      case 'array':
        // swift::Array<T> <> std::vector<T>
        return true
      case 'record':
        // Dictionary<K, V> <> std::unordered_map<K, V>
        return true
      case 'variant':
        // Variant_A_B_C <> std::variant<A, B, C>
        return true
      case 'tuple':
        // (A, B) <> std::tuple<A, B>
        return true
      case 'callback':
        // Swift Callback <> C++ Callback<...>
        // TODO: Change this to only return `true` if any of the parameters or return values need special handling, otherwise no
        return true
      case 'array-buffer':
        // TODO: Can this return `false`?
        return true
      case 'date':
        // Date <> double
        return true
      case 'promise':
        // Promise<T> <> Promise<T>
        return true
      case 'error':
        // Error <> std.exception_ptr
        return true
      case 'result-wrapper':
        // Result<T> <> T
        return true
      default:
        return false
    }
  }

  getRequiredBridge(): SwiftCxxHelper | undefined {
    // Since Swift doesn't support C++ templates, we need to create helper
    // functions that create those types (specialized) for us.
    // TODO: Move this somewhere else so we can remove SwiftCxxBridgedType
    return createSwiftCxxHelpers(wrapSwiftType(this.type))
  }

  getRequiredImports(language: Language): SourceImport[] {
    const imports = this.type.getRequiredImports(language)

    // Recursively look into referenced types (e.g. the `T` of a `optional<T>`, or `T` of a `T[]`)
    const referencedTypes = getReferencedTypes(this.type)
    referencedTypes.forEach((t) => {
      if (t === this.type) {
        // break a recursion - we already know this type
        return
      }
      const bridged = new SwiftCxxBridgedType(t)
      imports.push(...bridged.getRequiredImports(language))
    })

    return imports
  }

  getExtraFiles(): SourceFile[] {
    const files: SourceFile[] = []

    switch (this.type.kind) {
      case 'struct': {
        const struct = getTypeAs(this.type, StructType)
        const extensionFile = createSwiftStructBridge(struct)
        files.push(extensionFile)
        extensionFile.referencedTypes.forEach((t) => {
          const bridge = new SwiftCxxBridgedType(t)
          files.push(...bridge.getExtraFiles())
        })
        break
      }
      case 'record': {
        const record = getTypeAs(this.type, RecordType)
        const extensionFiles = createSwiftRecordBridge(record)
        files.push(...extensionFiles)
        const referencedTypes = extensionFiles.flatMap((f) => f.referencedTypes)
        referencedTypes.forEach((t) => {
          const bridge = new SwiftCxxBridgedType(t)
          files.push(...bridge.getExtraFiles())
        })
        break
      }
      case 'enum': {
        const enumType = getTypeAs(this.type, EnumType)
        const extensionFile = createSwiftEnumBridge(enumType)
        files.push(extensionFile)
        break
      }
      case 'callback': {
        const callbackType = getTypeAs(this.type, CallbackType)
        const extensionFile = createSwiftCallbackBridge(callbackType)
        files.push(extensionFile)
        extensionFile.referencedTypes.forEach((t) => {
          const bridge = new SwiftCxxBridgedType(t)
          files.push(...bridge.getExtraFiles())
        })
        break
      }
      case 'promise': {
        const promiseType = getTypeAs(this.type, PromiseType)
        const extensionFile = createSwiftPromiseBridge(promiseType)
        files.push(extensionFile)
        break
      }
      case 'variant': {
        const variant = getTypeAs(this.type, VariantType)
        const file = createSwiftVariant(variant)
        files.push(file)
        break
      }
    }

    // Recursively look into referenced types (e.g. the `T` of a `optional<T>`, or `T` of a `T[]`)
    const referencedTypes = getReferencedTypes(this.type)
    referencedTypes.forEach((t) => {
      if (t === this.type) {
        // break a recursion - we already know this type
        return
      }
      const bridged = new SwiftCxxBridgedType(t)
      files.push(...bridged.getExtraFiles())
    })

    return files
  }

  getTypeCode(language: 'swift' | 'c++'): string {
    return this.type.getCode(language)
  }

  parse(
    parameterName: string,
    _from: 'c++' | 'swift',
    _to: 'swift' | 'c++',
    _inLanguage: 'swift' | 'c++'
  ): string {
    return parameterName
  }

  parseFromCppToSwift(
    cppParameterName: string,
    _: string
  ): string {
    return cppParameterName
  }

  parseFromSwiftToCpp(
    swiftParameterName: string,
    _: string
  ): string {
    return swiftParameterName
  }
}
