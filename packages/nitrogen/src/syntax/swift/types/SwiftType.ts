import type { SourceImport } from '../../SourceFile.js'

/** C++ dependencies for a Swift representation. */
export interface SwiftTypeImports {
  /** Declarations needed before using this type in a C++ signature. */
  readonly requiredForwardDeclarations: string[]
  /** Headers safe to include in the C++ bridge imported by Swift. */
  readonly requiredDeclarationIncludes: SourceImport[]
  /** Headers needed by C++ implementations, after the generated Swift header. */
  readonly requiredImplementationIncludes: SourceImport[]
}
