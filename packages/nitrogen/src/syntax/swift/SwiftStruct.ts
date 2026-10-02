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
  const type = swiftType.type
  const fields = type.properties.map(
    (p) => `public var ${p.escapedName}: ${p.getCode('swift')}`
  )
  const params = type.properties
    .map((p) => `${p.escapedName}: ${p.getCode('swift')}`)
    .join(', ')
  const initializers = type.properties.map(
    (p) => `self.${p.escapedName} = ${p.escapedName}`
  )
  const interopParams = type.properties
    .map((p) => `_ ${p.escapedName}: ${wrapSwiftType(p).getCode('swift')}`)
    .join(', ')
  const interopValues = type.properties
    .map((p) => `${p.escapedName}: ${wrapSwiftType(p).toSwift(p.escapedName)}`)
    .join(', ')
  const accessors = type.properties.map((p) => {
    const field = wrapSwiftType(p)
    const body = `return ${field.fromSwift(`self.${p.escapedName}`)}`
    return `@_spi(NitroCxx)
public func get${capitalizeName(p.escapedName)}_cxx() -> ${field.getCode('swift')} {
  ${body}
}`
  })
  const imports = type.properties
    .flatMap((p) => p.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
  const swiftFile: SourceFile = {
    name: `${type.structName}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${type.structName}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx
${imports.filter(isNotDuplicate).join('\n')}

@_expose(Cxx)
public struct ${type.structName} {
  ${indent(fields.join('\n'), '  ')}

  public init(${params}) {
    ${indent(initializers.join('\n'), '    ')}
  }

  @_spi(NitroCxx)
  public static func init_cxx(${interopParams}) -> Self {
    return Self(${interopValues})
  }

  ${indent(accessors.join('\n\n'), '  ')}
}
`,
  }

  const cpp = swiftType.getCode('c++')
  const cppParams = type.properties.map(
    (p) =>
      `JSIConverter<${wrapSwiftType(p).getCode('c++')}>::fromJSI(runtime, object.getProperty(runtime, "${p.name}"))`
  )
  const fieldsToJSI = type.properties.map((p) => {
    const field = wrapSwiftType(p)
    const getter = `get${capitalizeName(p.escapedName)}_cxx`
    return `object.setProperty(runtime, "${p.name}", JSIConverter<${field.getCode('c++')}>::toJSI(runtime, value.${getter}()));`
  })
  const checks = type.properties.map(
    (p) =>
      `JSIConverter<${wrapSwiftType(p).getCode('c++')}>::canConvert(runtime, object.getProperty(runtime, "${p.name}"))`
  )
  const fromJSI = `auto object = value.asObject(runtime);\nreturn ${cpp}::init_cxx(${cppParams.join(', ')});`
  const toJSI = `jsi::Object object(runtime);\n${fieldsToJSI.join('\n')}\nreturn object;`
  const canConvert = `if (!value.isObject()) return false;
auto object = value.getObject(runtime);
if (!isPlainObject(runtime, object)) return false;
return ${checks.join(' && ')};`
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name: swiftType.name,
      cppType: cpp,
      forwardDeclaration: swiftType.forwardDeclaration,
      fromJSI,
      toJSI,
      canConvert,
    }),
  ]
}
