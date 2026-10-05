import type { SourceFile } from '../SourceFile.js'
import type { SwiftTypeImports } from './types/SwiftType.js'

/** Declarations contributed to the module's Swift C++ bridge header. */
export interface SwiftCxxBridge extends SwiftTypeImports {
  /** Aliases and adapters inside the module's bridge namespace. */
  readonly declarations: string[]
  /** Explicit template declarations outside the bridge namespace. */
  readonly externTemplateDeclarations: string[]
}

export interface SwiftGeneratedFiles {
  sourceFiles: SourceFile[]
  bridge: SwiftCxxBridge
}
