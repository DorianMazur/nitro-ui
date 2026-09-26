/**
 * An `ArrayBuffer` parameter that native code only borrows for the duration of a
 * synchronous method call.
 *
 * At runtime this is a plain `ArrayBuffer`, so JS callers pass any `ArrayBuffer`.
 * Natively it is a view into the JS buffer's memory without any copies or allocations:
 * - C++: `std::span<uint8_t>`
 * - Swift: `inout MutableRawSpan`
 *
 * The view must not be used after the method returns. To keep the data for longer,
 * copy it (`ArrayBuffer::copy(span)` in C++, `ArrayBuffer.copy(of: span.bytes)` in Swift).
 * In C++, a method that returns a Promise cannot take a `BorrowedArrayBuffer`.
 *
 * In Swift, the `MutableRawSpan` needs exclusive access to the buffer during the call.
 * Nitro throws if two borrowed parameters share memory, but it cannot detect JS touching
 * the buffer while the method runs, e.g. from a callback the method calls synchronously,
 * or through another parameter of the same method that is a plain `ArrayBuffer`.
 *
 * `BorrowedArrayBuffer` can only be used directly as a method parameter. It cannot be
 * used as a return type, property, struct field, callback parameter, or inside other types
 * such as arrays, optionals, variants or Promises.
 * It is not supported in Kotlin yet.
 * @example
 * ```ts
 * interface Hasher extends HybridObject<{ ios: 'swift' }> {
 *   update(data: BorrowedArrayBuffer): void
 * }
 * ```
 */
export type BorrowedArrayBuffer = ArrayBuffer & { readonly __borrowedTag?: never }
