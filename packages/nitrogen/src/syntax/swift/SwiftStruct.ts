import { NitroConfig } from '../../config/NitroConfig.js'
import { capitalizeName, indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftStructType } from './types/SwiftStructType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'
import { wrapSwiftType } from './wrapSwiftType.js'

export function createSwiftStructBridge(
  swiftType: SwiftStructType
): SourceFile[] {
  const structType = swiftType.type
  const swiftProperties = structType.properties.map(
    (p) => `public var ${p.escapedName}: ${p.getCode('swift')}`
  )
  const swiftInitializerParameters = structType.properties
    .map((p) => `${p.escapedName}: ${p.getCode('swift')}`)
    .join(', ')
  const swiftPropertyInitializers = structType.properties.map(
    (p) => `self.${p.escapedName} = ${p.escapedName}`
  )
  const swiftBridgeInitializerParameters = structType.properties
    .map((p) => `_ ${p.escapedName}: ${wrapSwiftType(p).getCode('swift')}`)
    .join(', ')
  const swiftBridgeInitializerArguments = structType.properties
    .map((p) => `${p.escapedName}: ${wrapSwiftType(p).toSwift(p.escapedName)}`)
    .join(', ')
  const swiftBridgeGetters = structType.properties.map((p) => {
    const swiftPropertyType = wrapSwiftType(p)
    const swiftGetterBody = `return ${swiftPropertyType.fromSwift(`self.${p.escapedName}`)}`
    return `
@_spi(NitroCxx)
public func get${capitalizeName(p.escapedName)}_cxx() -> ${swiftPropertyType.getCode('swift')} {
  ${swiftGetterBody}
}
`.trim()
  })
  const swiftImports = structType.properties
    .flatMap((p) => p.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
  const swiftFile: SourceFile = {
    name: `${structType.structName}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: ['swift'],
    content: `
${createFileMetadataString(`${structType.structName}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx
${swiftImports.filter(isNotDuplicate).join('\n')}

@_expose(Cxx)
public struct ${structType.structName} {
  ${indent(swiftProperties.join('\n'), '  ')}

  public init(${swiftInitializerParameters}) {
    ${indent(swiftPropertyInitializers.join('\n'), '    ')}
  }

  @_spi(NitroCxx)
  public static func init_cxx(${swiftBridgeInitializerParameters}) -> Self {
    return Self(${swiftBridgeInitializerArguments})
  }

  ${indent(swiftBridgeGetters.join('\n\n'), '  ')}
}
`.trim(),
  }

  const cppStructType = swiftType.getCode('c++')
  const cppInitializerArguments = structType.properties.map(
    (p) =>
      `JSIConverter<${wrapSwiftType(p).getCode('c++')}>::fromJSI(runtime, object.getProperty(runtime, "${p.name}"))`
  )
  const cppPropertyConversions = structType.properties.map((p) => {
    const swiftPropertyType = wrapSwiftType(p)
    const swiftGetterName = `get${capitalizeName(p.escapedName)}_cxx`
    return `object.setProperty(runtime, "${p.name}", JSIConverter<${swiftPropertyType.getCode('c++')}>::toJSI(runtime, value.${swiftGetterName}()));`
  })
  const cppPropertyChecks = structType.properties.map(
    (p) =>
      `JSIConverter<${wrapSwiftType(p).getCode('c++')}>::canConvert(runtime, object.getProperty(runtime, "${p.name}"))`
  )
  const fromJSIBody = `
auto object = value.asObject(runtime);
return ${cppStructType}::init_cxx(${cppInitializerArguments.join(', ')});
`.trim()
  const toJSIBody = `
jsi::Object object(runtime);
${cppPropertyConversions.join('\n')}
return object;
`.trim()
  const canConvertBody = `
if (!value.isObject()) return false;
auto object = value.getObject(runtime);
if (!isPlainObject(runtime, object)) return false;
return ${cppPropertyChecks.join(' && ')};
`.trim()
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name: swiftType.name,
      cppType: cppStructType,
      forwardDeclaration: swiftType.forwardDeclaration,
      fromJSI: fromJSIBody,
      toJSI: toJSIBody,
      canConvert: canConvertBody,
    }),
  ]
}
