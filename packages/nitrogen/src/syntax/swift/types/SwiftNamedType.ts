import { NamedWrappingType } from '../../types/NamedWrappingType.js'
import type { SwiftType } from './SwiftType.js'

export class SwiftNamedType
  extends NamedWrappingType<SwiftType>
  implements SwiftType
{
  get canImportFromCpp(): boolean {
    return this.type.canImportFromCpp
  }
  get needsSwiftConversion(): boolean {
    return this.type.needsSwiftConversion
  }
  fromSwift(value: string): string {
    return this.type.fromSwift(value)
  }
  toSwift(value: string): string {
    return this.type.toSwift(value)
  }
}
