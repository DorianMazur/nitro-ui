import { ArrayType } from "../types/ArrayType.js";
import { CallbackType } from "../types/CallbackType.js";
import { getTypeAs } from "../types/getTypeAs.js";
import { NamedWrappingType } from "../types/NamedWrappingType.js";
import { OptionalType } from "../types/OptionalType.js";
import { PromiseType } from "../types/PromiseType.js";
import { RecordType } from "../types/RecordType.js";
import { ResultWrappingType } from "../types/ResultWrappingType.js";
import type { Type } from "../types/Type.js";
import { SwiftAnyJSONType } from "./types/SwiftAnyJSONType.js";
import { SwiftArrayType } from "./types/SwiftArrayType.js";
import { SwiftCallbackType } from "./types/SwiftCallbackType.js";
import { SwiftNullType } from "./types/SwiftNullType.js";
import { SwiftOptionalType } from "./types/SwiftOptionalType.js";
import { SwiftPromiseType } from "./types/SwiftPromiseType.js";
import { SwiftRecordType } from "./types/SwiftRecordType.js";
import { SwiftResultWrappingType } from "./types/SwiftResultWrappingType.js";
import { SwiftStringType } from "./types/SwiftStringType.js";

export function wrapSwiftType(type: Type): Type {
  switch (type.kind) {
    case "number":
    case "boolean":
    case "int64":
    case "uint64":
    case "void":
      // Primitives are copied 1:1
      return type
    case "array-buffer":
      // The C++ ArrayBuffer type is used directly from Swift, transported as a protocol
      return type
    case "callback":
      // The C++ Callback type is used directly from Swift, as a specialized template
      const callbackType = getTypeAs(type, CallbackType)
      const returnType = wrapSwiftType(callbackType.returnType)
      const parametersTypes = callbackType.parameters.map((p) => new NamedWrappingType(p.name, wrapSwiftType(p)))
      return new SwiftCallbackType(returnType, parametersTypes)
    case "promise":
      // The C++ Promise type is used directly from Swift, as a specialized template
      const promiseType = getTypeAs(type, PromiseType)
      const resolvingType = wrapSwiftType(promiseType.resultingType)
      return new SwiftPromiseType(resolvingType)
    case "record":
      const recordType = getTypeAs(type, RecordType)
      const keyType = wrapSwiftType(recordType.keyType)
      const valueType = wrapSwiftType(recordType.valueType)
      return new SwiftRecordType(keyType, valueType)
    case "string":
      return new SwiftStringType()
    case "array":
      const arrayType = getTypeAs(type, ArrayType)
      const itemType = wrapSwiftType(arrayType.itemType)
      return new SwiftArrayType(itemType)
    case "optional":
      const optionalType = getTypeAs(type, OptionalType)
      const wrappingType = wrapSwiftType(optionalType.wrappingType)
      return new SwiftOptionalType(wrappingType)
    case "any-json":
      return new SwiftAnyJSONType()
    case "null":
      return new SwiftNullType()
    case "result-wrapper":
      const resultType = getTypeAs(type, ResultWrappingType)
      const resultingType = wrapSwiftType(resultType.result)
      return new SwiftResultWrappingType(resultingType)
    case "custom-type":
      throw new Error(`"custom-type" is not yet supported in Swift!`)
    case "enum":
    case "error":
    case "hybrid-object":
    case "hybrid-object-base":
    case "struct":
    case "tuple":
    case "variant":
    case "date":
      // TODO: Not yet implemented/bridged to Swift
      return type
  }
}
