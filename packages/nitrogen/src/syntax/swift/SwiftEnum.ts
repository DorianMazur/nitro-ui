import { NitroConfig } from '../../config/NitroConfig.js'
import { indent, toLowerCamelCase } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftEnumType } from './types/SwiftEnumType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

export function createSwiftEnumBridge(type: SwiftEnumType): SourceFile[] {
  const enumType = type.type
  const cases = enumType.enumMembers.map(
    (m) => `case \`${toLowerCamelCase(m.name)}\` = ${m.value}`
  )
  const initializeCases = enumType.enumMembers.map((m) =>
    `
case "${m.stringValue}":
  self = .${toLowerCamelCase(m.name)}
    `.trim()
  )
  const toStringCases = enumType.enumMembers.map((m) =>
    `
case .${toLowerCamelCase(m.name)}:
  return "${m.stringValue}"
`.trim()
  )

  const code = `
${createFileMetadataString(`${enumType.enumName}.swift`)}

import ${NitroConfig.current.getIosModuleName()}AppleCxx

/**
 * Represents the JS ${enumType.jsType} \`${enumType.enumName}\`.
 */
@_expose(Cxx)
public enum ${enumType.enumName}: Int32, Sendable {
  ${indent(cases.join('\n'), '  ')}

  public static func fromRawValue(_ value: Int32) -> Self {
    return Self(rawValue: value)!
  }
}

public extension ${enumType.enumName} {
  /**
   * Get a ${enumType.enumName} for the given String value, or
   * return \`nil\` if the given value was invalid/unknown.
   */
  init?(fromString string: String) {
    switch string {
      ${indent(initializeCases.join('\n'), '      ')}
      default:
        return nil
    }
  }

  /**
   * Get the String value this ${enumType.enumName} represents.
   */
  var stringValue: String {
    switch self {
      ${indent(toStringCases.join('\n'), '      ')}
    }
  }
}
  `.trim()

  const swiftFile: SourceFile = {
    content: code,
    language: 'swift',
    name: `${enumType.enumName}.swift`,
    platform: 'ios',
    subdirectory: [],
  }

  const cpp = type.getCode('c++')
  const originalCpp = enumType.getCode('c++', { fullyQualified: true })
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name: type.name,
      cppType: cpp,
      forwardDeclaration: type.forwardDeclaration,
      fromJSI: `if (!JSIConverter<${originalCpp}>::canConvert(runtime, value)) {
  throw std::invalid_argument("Invalid value for ${enumType.enumName}");
}
return ${cpp}::fromRawValue(static_cast<int32_t>(JSIConverter<${originalCpp}>::fromJSI(runtime, value)));`,
      toJSI: `return JSIConverter<${originalCpp}>::toJSI(runtime, static_cast<${originalCpp}>(value.getRawValue()));`,
      canConvert: `return JSIConverter<${originalCpp}>::canConvert(runtime, value);`,
    }),
  ]
}
