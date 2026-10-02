import type { Type } from '../../types/Type.js'

/** A concrete Swift representation used by C++ JSI converters. */
export interface SwiftType extends Type {
  /** Whether Swift can import this C++ representation directly. */
  readonly canImportFromCpp: boolean
  /** Whether the public Swift API needs conversion to this representation. */
  readonly needsSwiftConversion: boolean
  fromSwift(value: string): string
  toSwift(value: string): string
}
