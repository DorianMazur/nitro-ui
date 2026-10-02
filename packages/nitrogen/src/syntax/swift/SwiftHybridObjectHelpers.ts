import { NitroConfig } from '../../config/NitroConfig.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftHybridObjectType } from './types/SwiftHybridObjectType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'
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

export function createSwiftHybridObjectConverter(
  type: SwiftHybridObjectType
): SourceFile[] {
  const hybrid = type.type
  const cpp = type.getCode('c++')
  const bridge = `${NitroConfig.current.getSwiftBridgeNamespace('c++')}::${getHybridObjectBridgeNames(hybrid).get}`
  const converter = `JSIConverter<${hybrid.getCode('c++', { fullyQualified: true })}>`
  const fromJSI = `
auto hybridSpec = ${converter}::fromJSI(runtime, value);
return ${cpp}::fromUnsafe(${bridge}(hybridSpec));
`.trim()
  // Swift exports class methods as non-const; copy the reference wrapper to call them.
  const toJSI = `
${cpp} wrapper = value;
return ${converter}::toJSI(runtime, wrapper.getCxxPart());
`.trim()
  return createSwiftJSIConverter({
    name: type.name,
    cppType: cpp,
    forwardDeclaration: type.forwardDeclaration,
    fromJSI,
    toJSI,
    canConvert: `return ${converter}::canConvert(runtime, value);`,
  })
}
