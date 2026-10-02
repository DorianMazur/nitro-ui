import { ArrayType } from '../types/ArrayType.js'
import { getReferencedTypes } from '../getReferencedTypes.js'
import { CallbackType } from '../types/CallbackType.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { NamedWrappingType } from '../types/NamedWrappingType.js'
import { OptionalType } from '../types/OptionalType.js'
import { PromiseType } from '../types/PromiseType.js'
import { RecordType } from '../types/RecordType.js'
import type { Type } from '../types/Type.js'
import { SwiftAnyJSONType } from './types/SwiftAnyJSONType.js'
import { SwiftArrayType } from './types/SwiftArrayType.js'
import { SwiftCallbackType } from './types/SwiftCallbackType.js'
import { SwiftNullType } from './types/SwiftNullType.js'
import { SwiftOptionalType } from './types/SwiftOptionalType.js'
import { SwiftPromiseType } from './types/SwiftPromiseType.js'
import { SwiftRecordType } from './types/SwiftRecordType.js'
import { SwiftStringType } from './types/SwiftStringType.js'

import { EnumType } from '../types/EnumType.js'
import { SwiftEnumType } from './types/SwiftEnumType.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { StructType } from '../types/StructType.js'
import { SwiftHybridObjectType } from './types/SwiftHybridObjectType.js'
import { SwiftStructType } from './types/SwiftStructType.js'
import { SwiftErrorType } from './types/SwiftErrorType.js'
import { SwiftUnsupportedType } from './types/SwiftUnsupportedType.js'

function wrapSwiftTemplateArgument(type: Type): Type {
  if (type instanceof NamedWrappingType)
    return wrapSwiftTemplateArgument(type.type)
  // Swift's Array/Optional templates require metadata constraints that are only
  // declared in the generated Swift header, after Swift imports our aliases.
  // TODO: Support these arguments without forward-declaring constrained templates.
  if (type.kind === 'array' || type.kind === 'optional')
    return new SwiftUnsupportedType(type)
  return wrapSwiftType(type)
}

export function isSwiftTypeSupported(type: Type): boolean {
  return getReferencedTypes(type).every((referenced) => {
    const wrapped = wrapSwiftType(referenced)
    if (wrapped instanceof SwiftUnsupportedType) return false
    if (wrapped instanceof SwiftPromiseType)
      return !(wrapped.resultingType instanceof SwiftUnsupportedType)
    if (wrapped instanceof SwiftCallbackType)
      return (
        !(wrapped.returnType instanceof SwiftUnsupportedType) &&
        wrapped.parameters.every(
          (p) =>
            !(
              p instanceof NamedWrappingType &&
              p.type instanceof SwiftUnsupportedType
            )
        )
      )
    return true
  })
}

export function wrapSwiftType(type: Type): Type {
  if (type instanceof NamedWrappingType) return wrapSwiftType(type.type)
  switch (type.kind) {
    case 'number':
    case 'boolean':
    case 'int64':
    case 'uint64':
    case 'void':
    case 'array-buffer':
      return type
    case 'enum':
      return new SwiftEnumType(getTypeAs(type, EnumType))
    case 'callback': {
      const callback = getTypeAs(type, CallbackType)
      return new SwiftCallbackType(
        wrapSwiftTemplateArgument(callback.returnType),
        callback.parameters.map(
          (p) => new NamedWrappingType(p.name, wrapSwiftTemplateArgument(p))
        )
      )
    }
    case 'promise':
      return new SwiftPromiseType(
        wrapSwiftTemplateArgument(getTypeAs(type, PromiseType).resultingType)
      )
    case 'record': {
      const record = getTypeAs(type, RecordType)
      return new SwiftRecordType(
        wrapSwiftType(record.keyType),
        wrapSwiftType(record.valueType)
      )
    }
    case 'string':
      return new SwiftStringType()
    case 'array':
      return new SwiftArrayType(
        wrapSwiftType(getTypeAs(type, ArrayType).itemType)
      )
    case 'optional':
      return new SwiftOptionalType(
        wrapSwiftType(getTypeAs(type, OptionalType).wrappingType)
      )
    case 'any-json':
      return new SwiftAnyJSONType()
    case 'null':
      return new SwiftNullType()
    case 'error':
      return new SwiftErrorType()
    case 'hybrid-object':
      return new SwiftHybridObjectType(getTypeAs(type, HybridObjectType))
    case 'struct': {
      const struct = getTypeAs(type, StructType)
      return new SwiftStructType(struct.structName, struct.properties)
    }
    case 'custom-type':
    case 'hybrid-object-base':
    case 'tuple':
    case 'variant':
    case 'date':
      return new SwiftUnsupportedType(type)
  }
}
