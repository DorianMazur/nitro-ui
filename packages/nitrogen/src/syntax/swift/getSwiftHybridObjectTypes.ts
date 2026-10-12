import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import type { SwiftType } from './types/SwiftType.js'
import { wrapSwiftType } from './wrapSwiftType.js'

/** Collect the concrete Swift representations used by a HybridObject's API. */
export function getSwiftHybridObjectTypes(spec: HybridObjectSpec): SwiftType[] {
  return [
    ...spec.properties.map((property) =>
      wrapSwiftType(property.type, 'property')
    ),
    ...spec.methods.flatMap((method) => [
      wrapSwiftType(method.returnType, 'return'),
      ...method.parameters.map((parameter) =>
        wrapSwiftType(parameter.type, 'parameter')
      ),
    ]),
    wrapSwiftType(new HybridObjectType(spec)),
  ]
}
