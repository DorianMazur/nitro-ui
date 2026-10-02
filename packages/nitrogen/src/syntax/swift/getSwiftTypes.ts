import { getAllKnownTypes } from '../createType.js'
import { getReferencedTypes } from '../getReferencedTypes.js'
import { CallbackType } from '../types/CallbackType.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { NamedWrappingType } from '../types/NamedWrappingType.js'
import { PromiseType } from '../types/PromiseType.js'
import type { Type } from '../types/Type.js'

/** Visit public types once, including the promises returned by Callback.callAsync. */
export function getSwiftTypes(
  roots: Type[] = getAllKnownTypes('swift')
): Type[] {
  const types = new Map<string, Type>()
  for (let type of roots.flatMap(getReferencedTypes)) {
    while (type instanceof NamedWrappingType) type = type.type
    const options = { fullyQualified: true, includeNameInfo: false }
    types.set(type.getCode('c++', options), type)
    if (type.kind === 'callback') {
      const promise = new PromiseType(getTypeAs(type, CallbackType).returnType)
      types.set(promise.getCode('c++', options), promise)
    }
  }
  return [...types.values()]
}
