import { NitroConfig } from '../../../config/NitroConfig.js'
import type { Language } from '../../../getPlatformSpecs.js'
import { escapeCppName } from '../../helpers.js'
import type { SourceFile } from '../../SourceFile.js'
import { PromiseType } from '../../types/PromiseType.js'
import { createSwiftPromiseBridge } from '../SwiftPromise.js'
import { wrapSwiftType } from '../wrapSwiftType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftPromiseType extends PromiseType implements SwiftType {
  override readonly resultingType: SwiftType

  constructor(readonly type: PromiseType) {
    const resultingType = wrapSwiftType(type.resultingType)
    super(resultingType)
    this.resultingType = resultingType
  }

  override get specializationName(): string {
    return `Promise_${escapeCppName(this.resultingType.getCode('c++'))}`
  }
  readonly canImportFromCpp = true
  toSwift(value: string): string {
    return value
  }

  get needsSwiftConversion(): boolean {
    return true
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
  fromSwift(value: string): string {
    return `${value}.toCpp()`
  }
}
