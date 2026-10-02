import { escapeCppName } from '../helpers.js'
import { HybridObjectType } from '../types/HybridObjectType.js'

export function getHybridObjectBridgeNames(type: HybridObjectType) {
  const strong = escapeCppName(type.getCode('c++'))
  const weak = escapeCppName(type.getCode('c++', { mode: 'weak' }))
  return {
    strong,
    weak,
    create: `create_${strong}`,
    get: `get_${strong}`,
    weakify: `weakify_${strong}`,
  }
}
