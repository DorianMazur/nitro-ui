import type { SourceFile } from '../SourceFile.js'
import { createFileMetadataString } from '../helpers.js'
import { indent, toLowerCamelCase } from '../../utils.js'
import type { EnumMember } from '../types/EnumType.js'
import { includeNitroHeader } from './includeNitroHeader.js'
import { NitroConfig } from '../../config/NitroConfig.js'

/** Use byte literals for ASCII, and UTF-16 code units for all other strings. */
function getStringLiteral(value: string): {
  code: string
  encoding: 'Ascii' | 'Utf16'
} {
  const isAscii = /^[\x00-\x7f]*$/.test(value)
  const prefix = isAscii ? '' : 'u'
  let literal = `${prefix}"`
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i)
    const character = value[i]!
    if (character === '"' || character === '\\') {
      literal += `\\${character}`
    } else if (code >= 0x20 && code <= 0x7e) {
      literal += character
    } else {
      literal += `\\x${code.toString(16).padStart(4, '0')}`
      // C++ hex escapes consume all following hex digits. End this literal
      // before a printable hex digit, then concatenate the remaining text.
      if (/[0-9a-fA-F]/.test(value[i + 1] ?? '')) {
        literal += `" ${prefix}"`
      }
    }
  }
  return { code: `${literal}"`, encoding: isAscii ? 'Ascii' : 'Utf16' }
}

/**
 * Creates a C++ enum that converts to a TypeScript union (aka just strings).
 */
export function createCppUnion(
  typename: string,
  enumMembers: EnumMember[]
): SourceFile {
  // Namespace typename
  const fullyQualifiedTypename = NitroConfig.current.getCxxNamespace(
    'c++',
    typename
  )
  const cppEnumMembers = enumMembers
    .map(
      (m, i) => `${m.name}      SWIFT_NAME(${toLowerCamelCase(m.name)}) = ${i},`
    )
    .join('\n')
  const cppFromJsiHashCases = enumMembers
    .map((v) => {
      const { code: literal } = getStringLiteral(v.stringValue)
      return `
case hashString(${literal}):
  if (equals(${literal})) {
    return ${fullyQualifiedTypename}::${v.name};
  }
  break;`.trim()
    })
    .join('\n')
  const cppToJsiCases = enumMembers
    .map((v) => {
      const { code, encoding } = getStringLiteral(v.stringValue)
      return `case ${fullyQualifiedTypename}::${v.name}: return jsi::String::createFrom${encoding}(runtime, ${code}, ${v.stringValue.length});`
    })
    .join('\n')
  const cxxNamespace = NitroConfig.current.getCxxNamespace('c++')

  const cppCode = `
${createFileMetadataString(`${typename}.hpp`)}

#pragma once

${includeNitroHeader('JSIString.hpp')}
${includeNitroHeader('JSIConverter.hpp')}
${includeNitroHeader('NitroDefines.hpp')}
#include <optional>

namespace ${cxxNamespace} {

  /**
   * An enum which can be represented as a JavaScript union (${typename}).
   */
  enum class ${typename} {
    ${indent(cppEnumMembers, '    ')}
  } CLOSED_ENUM;

} // namespace ${cxxNamespace}

namespace margelo::nitro {

  // C++ ${typename} <> JS ${typename} (union)
  template <>
  struct JSIConverter<${fullyQualifiedTypename}> final {
    static inline ${fullyQualifiedTypename} fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
      jsi::String string = arg.asString(runtime);
      if (auto result = tryFromJSI(runtime, string)) {
        return *result;
      }
      throw std::invalid_argument("Cannot convert \\"" + string.utf8(runtime) + "\\" to enum ${typename} - invalid value!");
    }
    static inline jsi::Value toJSI(jsi::Runtime& runtime, ${fullyQualifiedTypename} arg) {
      switch (arg) {
        ${indent(cppToJsiCases, '        ')}
        default: [[unlikely]]
          throw std::invalid_argument("Cannot convert ${typename} to JS - invalid value: "
                                    + std::to_string(static_cast<int>(arg)) + "!");
      }
    }
    static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
      if (!value.isString()) {
        return false;
      }
      return tryFromJSI(runtime, value.getString(runtime)).has_value();
    }

  private:
    static inline std::optional<${fullyQualifiedTypename}> tryFromJSI(jsi::Runtime& runtime, const jsi::String& string) {
      auto match = [](uint64_t hash, const auto& equals) -> std::optional<${fullyQualifiedTypename}> {
        switch (hash) {
          ${indent(cppFromJsiHashCases, '          ')}
          default: break;
        }
        return std::nullopt;
      };
      return matchString<${fullyQualifiedTypename}>(runtime, string, match);
    }
  };

} // namespace margelo::nitro
          `
  return {
    content: cppCode,
    name: `${typename}.hpp`,
    subdirectory: [],
    language: 'c++',
    platform: 'shared',
  }
}
