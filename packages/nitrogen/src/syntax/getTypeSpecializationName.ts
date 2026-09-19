import { getReferencedTypes } from './getReferencedTypes.js'
import { escapeCppName } from './helpers.js'
import { FunctionType } from './types/FunctionType.js'
import { getTypeAs } from './types/getTypeAs.js'
import type { Type } from './types/Type.js'

/** Keep callback calling modes distinct even when their C++ types are identical. */
export function getTypeSpecializationName(type: Type): string {
  const name = escapeCppName(type.getCode('c++'))
  const callbackModes = getReferencedTypes(type)
    .filter((t) => t.kind === 'function')
    .map((t) => (getTypeAs(t, FunctionType).isSync ? 'Sync' : 'Async'))
  return [name, ...callbackModes].join('_')
}
