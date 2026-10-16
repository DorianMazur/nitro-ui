import { createSwiftConverter, getSwiftConverter } from './SwiftConverter.js'
import { capitalizeName, indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftStructType } from './types/SwiftStructType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'
import { getImportsCode } from '../getImportCode.js'
import {
  getProtocolConformanceImports,
  getSwiftImports,
} from './getSwiftImports.js'

function getSwiftStringLiteral(value: string): string {
  const characters = Array.from(value, (character) => {
    switch (character) {
      case '\\':
        return '\\\\'
      case '"':
        return '\\"'
      default: {
        const codePoint = character.codePointAt(0)
        if (codePoint != null && (codePoint < 0x20 || codePoint === 0x7f)) {
          return `\\u{${codePoint.toString(16)}}`
        }
        return character
      }
    }
  })
  return `
"${characters.join('')}"
`.trim()
}

function createSwiftStructCodableMembers(swiftType: SwiftStructType): string {
  const properties = swiftType.type.properties
  const requiresExplicitCoding = properties.some(
    (property) =>
      property.name !== property.escapedName ||
      property.escapedName === 'CodingKeys'
  )
  if (!swiftType.isCodable || !requiresExplicitCoding) {
    return ''
  }

  const propertyNames = new Set(
    properties.map((property) => property.escapedName)
  )
  let codingKeysName = '__NitroCodingKeys'
  let suffix = 1
  while (propertyNames.has(codingKeysName)) {
    codingKeysName = `__NitroCodingKeys${suffix}`
    suffix += 1
  }

  const codingKeys = properties.map((property) => {
    const originalName = getSwiftStringLiteral(property.name)
    return `
case \`${property.escapedName}\` = ${originalName}
`.trim()
  })
  const decodings = properties.map((property) => {
    const decodeMethod =
      property.kind === 'optional' ? 'decodeIfPresent' : 'decode'
    return `
self.${property.escapedName} = try ${decodeMethod}(.${property.escapedName})
`.trim()
  })
  const encodings = properties.map((property) => {
    const encodeMethod =
      property.kind === 'optional' ? 'encodeIfPresent' : 'encode'
    return `
try container.${encodeMethod}(self.${property.escapedName}, forKey: .${property.escapedName})
`.trim()
  })
  return `
public init(from decoder: any Decoder) throws {
  let container = try decoder.container(keyedBy: ${codingKeysName}.self)
  // Infer types from the properties so their names cannot shadow type names.
  func decode<T: Decodable>(_ key: ${codingKeysName}) throws -> T {
    return try container.decode(T.self, forKey: key)
  }
  func decodeIfPresent<T: Decodable>(_ key: ${codingKeysName}) throws -> T? {
    return try container.decodeIfPresent(T.self, forKey: key)
  }
  ${indent(decodings.join('\n'), '  ')}
}

public func encode(to encoder: any Encoder) throws {
  var container = encoder.container(keyedBy: ${codingKeysName}.self)
  ${indent(encodings.join('\n'), '  ')}
}

private enum ${codingKeysName}: String, CodingKey {
  ${indent(codingKeys.join('\n'), '  ')}
}
`.trim()
}

export function createSwiftStructBridge(
  swiftType: SwiftStructType
): SourceFile[] {
  const structType = swiftType.type
  const conformances = swiftType.getProtocolConformances()
  const protocolNames = conformances.map((conformance) => conformance.name)
  const conformancePrefix = protocolNames.length > 0 ? ': ' : ''
  const swiftProperties = structType.properties.map(
    (p) => `public let ${p.escapedName}: ${p.getCode('swift', { context: 'property' })}`
  )
  const swiftInitializerParameters = structType.properties
    .map((p) => `${p.escapedName}: ${p.getCode('swift', { context: 'property' })}`)
    .join(', ')
  const swiftPropertyInitializers = structType.properties.map(
    (p) => `self.${p.escapedName} = ${p.escapedName}`
  )
  const swiftCodableMembers = createSwiftStructCodableMembers(swiftType)
  const swiftBridgeInitializerParameters = swiftType.properties
    .map((p) => `_ ${p.escapedName}: ${p.getCode('swift', { context: 'property' })}`)
    .join(', ')
  const swiftBridgeInitializerArguments = swiftType.properties
    .map((p) => `${p.escapedName}: ${p.toSwift(p.escapedName)}`)
    .join(', ')
  const swiftBridgeGetters = swiftType.properties.map((p) => {
    const swiftGetterBody = `return ${p.fromSwift(`self.${p.escapedName}`)}`
    return `
@_spi(NitroCxx)
public borrowing func get${capitalizeName(p.escapedName)}_cxx() -> ${p.getCode('swift', { context: 'return' })} {
  ${swiftGetterBody}
}
`.trim()
  })
  const swiftImports = getImportsCode([
    ...getProtocolConformanceImports(conformances),
    ...getSwiftImports(
      [...structType.properties, ...swiftType.properties],
      'public'
    ),
    { language: 'swift', name: 'NitroModulesAppleSwift', access: 'internal' },
    { language: 'swift', name: 'CxxStdlib', access: 'internal' },
  ])
  const swiftFile: SourceFile = {
    name: `${structType.structName}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${structType.structName}.swift`)}

${swiftImports}

@_expose(Cxx)
public struct ${structType.structName}${conformancePrefix}${protocolNames.join(', ')} {
  ${indent(swiftProperties.join('\n'), '  ')}

  public init(${swiftInitializerParameters}) {
    ${indent(swiftPropertyInitializers.join('\n'), '    ')}
  }

  ${indent(swiftCodableMembers, '  ')}

  @_spi(NitroCxx)
  public static func init_cxx(${swiftBridgeInitializerParameters}) -> Self {
    return Self(${swiftBridgeInitializerArguments})
  }

  ${indent(swiftBridgeGetters.join('\n\n'), '  ')}
}
`.trim(),
  }

  const cppStructType = swiftType.getCode('c++', { context: 'value' })
  const cppInitializerArguments = swiftType.properties.map(
    (p) =>
      `JSIConverter<${p.getCode('c++', { context: 'type-argument' })}>::fromJSI(runtime, object.getProperty(runtime, PropNameIDCache::get(runtime, "${p.name}")))`
  )
  const cppPropertyConversions = swiftType.properties.map((p) => {
    const swiftGetterName = `get${capitalizeName(p.escapedName)}_cxx`
    return `object.setProperty(runtime, PropNameIDCache::get(runtime, "${p.name}"), JSIConverter<${p.getCode('c++', { context: 'type-argument' })}>::toJSI(runtime, value.${swiftGetterName}()));`
  })
  const cppPropertyChecks = swiftType.properties.map(
    (p) =>
      `JSIConverter<${p.getCode('c++', { context: 'type-argument' })}>::canConvert(runtime, object.getProperty(runtime, PropNameIDCache::get(runtime, "${p.name}")))`
  )
  const jsToSwiftConverterCode = `
auto object = value.asObject(runtime);
return ${cppStructType}::init_cxx(${cppInitializerArguments.join(', ')});
`.trim()
  const swiftToJSConverterCode = `
jsi::Object object(runtime);
${cppPropertyConversions.join('\n')}
return object;
`.trim()
  const jsCanConvertCode = `
if (!value.isObject()) return false;
auto object = value.getObject(runtime);
if (!isPlainObject(runtime, object)) return false;
return ${cppPropertyChecks.join(' && ')};
`.trim()
  const cppNativeStructType = structType.getCode('c++', {
    context: 'value',
    fullyQualified: true,
  })
  const cppInitializerValues = structType.properties.map(
    (property) =>
      `${getSwiftConverter(property)}::fromSwift(value.get${capitalizeName(property.escapedName)}_cxx())`
  )
  const swiftInitializerValues = structType.properties.map(
    (property) =>
      `${getSwiftConverter(property)}::toSwift(value.${property.escapedName})`
  )
  const swiftToCppConverterCode = `return ${cppNativeStructType}(${cppInitializerValues.join(', ')});`
  const cppToSwiftConverterCode = `return SwiftType::init_cxx(${swiftInitializerValues.join(', ')});`
  return [
    swiftFile,
    ...createSwiftConverter({
      name: swiftType.name,
      cppType: structType,
      swiftType,
      fromSwift: swiftToCppConverterCode,
      toSwift: cppToSwiftConverterCode,
    }),
    ...createSwiftJSIConverter({
      name: swiftType.name,
      cppType: cppStructType,
      forwardDeclaration: swiftType.forwardDeclaration,
      imports: [
        {
          language: 'c++',
          declaration: {
            name: 'NitroModulesCxx/PropNameIDCache.hpp',
            space: 'system',
          },
        },
      ],
      fromJSI: jsToSwiftConverterCode,
      toJSI: swiftToJSConverterCode,
      canConvert: jsCanConvertCode,
    }),
  ]
}
