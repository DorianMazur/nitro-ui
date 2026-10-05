import type { SourceImport } from '../../SourceFile.js'
import type { Type } from '../../types/Type.js'

/** C++ dependencies for a Swift representation. */
export interface SwiftTypeImports {
  /** Declarations needed before using this type in a C++ signature. */
  readonly requiredForwardDeclarations: string[]
  /** Headers safe to include in the C++ bridge imported by Swift. */
  readonly requiredDeclarationIncludes: SourceImport[]
  /** Headers needed by C++ implementations, after the generated Swift header. */
  readonly requiredImplementationIncludes: SourceImport[]
}

/** A concrete Swift representation used by C++ JSI converters. */
export interface SwiftType extends Type, SwiftTypeImports {
  /** Whether Swift can import this C++ representation directly. */
  readonly canImportFromCpp: boolean
  /** Whether the public Swift API needs conversion to this representation. */
  readonly needsSwiftConversion: boolean
  fromSwift(value: string): string
  toSwift(value: string): string
}
