import { NitroConfig } from '../../../config/NitroConfig.js'
import { escapeCppName } from '../../helpers.js'
import type { Language } from '../../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../../SourceFile.js'
import type { Type } from '../../types/Type.js'

/** Keeps unfinished types out of Swift's C++ header while producing an explicit runtime failure. */
export class SwiftUnsupportedType implements Type {
  constructor(readonly type: Type) {}
  get kind() {
    return this.type.kind
  }
  get canBePassedByReference() {
    return false
  }
  get isEquatable() {
    return false
  }
  get specializationName() {
    return `Unsupported_${escapeCppName(this.type.getCode('c++'))}`
  }
  get tag(): string {
    let hash = 0xcbf29ce484222325n
    for (const char of this.type.getCode('c++'))
      hash = BigInt.asUintN(
        64,
        (hash ^ BigInt(char.charCodeAt(0))) * 0x100000001b3n
      )
    // Swift prints template arguments without integer suffixes in its C++ header.
    return `${hash & 0x7fffffffffffffffn}`
  }
  getCode(language: Language): string {
    return language === 'c++'
      ? `margelo::nitro::UnsupportedSwiftType<${this.tag}ULL>`
      : `${NitroConfig.current.getSwiftBridgeNamespace('swift')}.${this.specializationName}`
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
  getRequiredImports(_language: Language): SourceImport[] {
    return []
  }
  fromSwift(_value: string): string {
    return `fatalError("${this.kind} is not yet supported by Swift interop")`
  }
  toSwift(_value: string): string {
    return `fatalError("${this.kind} is not yet supported by Swift interop")`
  }
}
