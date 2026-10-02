import type { Type } from '../types/Type.js'
import type { SourceFile } from '../SourceFile.js'
import { getSwiftTypes } from './getSwiftTypes.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { CallbackType } from '../types/CallbackType.js'
import { PromiseType } from '../types/PromiseType.js'
import { RecordType } from '../types/RecordType.js'
import { StructType } from '../types/StructType.js'
import { EnumType } from '../types/EnumType.js'
import { VariantType } from '../types/VariantType.js'
import { createSwiftCallbackBridge } from './SwiftCallback.js'
import { createSwiftPromiseBridge } from './SwiftPromise.js'
import { createSwiftRecordBridge } from './SwiftRecord.js'
import { createSwiftStructBridge } from './SwiftStruct.js'
import { createSwiftEnumBridge } from './SwiftEnum.js'
import { createSwiftVariant } from './SwiftVariant.js'

export function createSwiftTypeFiles(types: Type[]): SourceFile[] {
  return getSwiftTypes(types).flatMap((type) => {
    switch (type.kind) {
      case 'callback':
        return [createSwiftCallbackBridge(getTypeAs(type, CallbackType))]
      case 'promise':
        return [createSwiftPromiseBridge(getTypeAs(type, PromiseType))]
      case 'record':
        return [createSwiftRecordBridge(getTypeAs(type, RecordType))]
      case 'struct':
        return [createSwiftStructBridge(getTypeAs(type, StructType))]
      case 'enum':
        return [createSwiftEnumBridge(getTypeAs(type, EnumType))]
      case 'variant':
        return [createSwiftVariant(getTypeAs(type, VariantType))]
      default:
        return []
    }
  })
}
