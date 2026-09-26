import type { Language } from '../../getPlatformSpecs.js'
import type { SourceFile, SourceImport } from '../SourceFile.js'
import type { Type, TypeKind } from './Type.js'

/**
 * A JS `ArrayBuffer` that is only borrowed for the duration of a synchronous method call.
 * C++ gets a `std::span<uint8_t>` and Swift an `inout MutableRawSpan` pointing into the JS buffer.
 *
 * Borrowing is only sound for direct method parameters, see `assertNoBorrowedArrayBuffer(...)`.
 */
export class BorrowedArrayBufferType implements Type {
  get canBePassedByReference(): boolean {
    // It's a pointer + size.
    return false
  }

  get kind(): TypeKind {
    return 'borrowed-array-buffer'
  }
  get isEquatable(): boolean {
    return false
  }

  getCode(language: Language): string {
    switch (language) {
      case 'c++':
        return 'std::span<uint8_t>'
      case 'swift':
        // Parameters are passed as `inout` (see `Parameter`)
        return 'MutableRawSpan'
      default:
        throw new Error(
          `Language ${language} is not yet supported for BorrowedArrayBufferType!`
        )
    }
  }
  getExtraFiles(): SourceFile[] {
    return []
  }
  getRequiredImports(language: Language): SourceImport[] {
    const imports: SourceImport[] = []
    if (language === 'c++') {
      imports.push(
        {
          language: 'c++',
          name: 'span',
          space: 'system',
        },
        {
          language: 'c++',
          name: 'cstdint',
          space: 'system',
        }
      )
    }
    return imports
  }
}
