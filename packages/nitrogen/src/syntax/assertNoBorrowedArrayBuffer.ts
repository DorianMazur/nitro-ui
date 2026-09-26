import { getReferencedTypes } from './getReferencedTypes.js'
import { getTypeAs } from './types/getTypeAs.js'
import { StructType } from './types/StructType.js'
import type { Type } from './types/Type.js'
import type { Method } from './Method.js'

function containsBorrowedArrayBuffer(type: Type): boolean {
  return getReferencedTypes(type).some(
    (t) => t.kind === 'borrowed-array-buffer'
  )
}

/**
 * Returns the innermost struct field that contains a `BorrowedArrayBuffer`, if any.
 */
function findBorrowedStructField(type: Type): string | undefined {
  for (const t of getReferencedTypes(type)) {
    if (t.kind !== 'struct') continue
    const struct = getTypeAs(t, StructType)
    for (const field of struct.properties) {
      if (!containsBorrowedArrayBuffer(field)) continue
      return (
        findBorrowedStructField(field) ??
        `field "${field.name}" of struct ${struct.structName}`
      )
    }
  }
  return undefined
}

/**
 * A `BorrowedArrayBuffer` is only valid during the synchronous call it is passed to,
 * so it may only be used directly as a method parameter.
 * Throws if the given `type` is, or contains, a `BorrowedArrayBuffer`.
 */
export function assertNoBorrowedArrayBuffer(type: Type, usage: string): void {
  if (containsBorrowedArrayBuffer(type)) {
    const structField = findBorrowedStructField(type)
    const location = structField != null ? `${usage}, ${structField}` : usage
    throw new Error(
      `BorrowedArrayBuffer can only be used directly as a method parameter, ` +
        `because it is only valid during the synchronous method call! (In ${location})\n` +
        `- Use ArrayBuffer instead for return values, properties, struct fields, callbacks, Promises, ` +
        `optionals, and types nested in arrays, records, tuples or variants.`
    )
  }
}

/**
 * C++ cannot stop an implementation from using the `std::span` in the async part of a Promise
 * (e.g. `Promise<T>::async([=] { ... })`), which would read freed memory after the call returned.
 * Swift rejects that at compile time, so this is only checked for C++ implementations.
 */
export function assertNoBorrowedArrayBufferInCppPromise(method: Method): void {
  const returnsPromise = getReferencedTypes(method.returnType).some(
    (t) => t.kind === 'promise'
  )
  if (!returnsPromise) return
  const borrowed = method.parameters.find(
    (p) => p.type.kind === 'borrowed-array-buffer'
  )
  if (borrowed == null) return
  throw new Error(
    `BorrowedArrayBuffer cannot be a parameter of a C++ method that returns a Promise, ` +
      `because the Promise could still use it after the method returned! ` +
      `(In parameter "${borrowed.name}" of ${method.jsSignature})\n` +
      `- Use ArrayBuffer instead, or implement the HybridObject in Swift, where the compiler checks this.`
  )
}
