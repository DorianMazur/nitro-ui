//
//  BorrowedArrayBufferHelper.swift
//  NitroModules
//
//  Created by Marc Rousavy on 26.09.26.
//

/// Used by nitrogen-generated code for `BorrowedArrayBuffer` parameters,
/// which are passed to Swift as `inout MutableRawSpan`.
public final class BorrowedArrayBufferHelper {
  /**
   * Throws if the two borrowed buffers share memory, e.g. if JS passed the same `ArrayBuffer` twice.
   * A `MutableRawSpan` requires exclusive access to its memory, so two of them must not overlap.
   */
  public static func assertNoOverlap(
    _ first: UnsafeMutableRawBufferPointer,
    _ firstName: String,
    _ second: UnsafeMutableRawBufferPointer,
    _ secondName: String
  ) throws {
    guard let firstStart = first.baseAddress, let secondStart = second.baseAddress,
      !first.isEmpty, !second.isEmpty
    else {
      return
    }
    if firstStart < secondStart + second.count && secondStart < firstStart + first.count {
      throw RuntimeError.error(
        withMessage: "`\(firstName)` and `\(secondName)` point to the same memory! "
          + "Borrowed ArrayBuffers are passed to Swift as exclusive `MutableRawSpan`s, "
          + "so pass separate ArrayBuffers, or copy one of them first.")
    }
  }
}
