import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'

interface SwiftJSIConverterImplementation {
  name: string
  cppType: string
  forwardDeclaration: string
  fromJSI: string
  toJSI: string
  canConvert: string
  includes?: string[]
}

/** Shared file layout; each Swift type supplies its own converter implementation. */
export function createSwiftJSIConverter(
  converter: SwiftJSIConverterImplementation
): SourceFile[] {
  const converterName = `JSIConverter+${converter.name}`
  const {
    cppType,
    forwardDeclaration,
    fromJSI: fromJSIBody,
    toJSI: toJSIBody,
    canConvert: canConvertBody,
  } = converter
  return [
    {
      name: `${converterName}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      directory: 'bridge',
      content: `
${createFileMetadataString(`${converterName}.hpp`)}

#pragma once

#include <NitroModulesCxx/JSIConverter.hpp>

${forwardDeclaration}

namespace margelo::nitro {

  template <>
  struct JSIConverter<${cppType}> {
    static ${cppType} fromJSI(jsi::Runtime& runtime, const jsi::Value& value);
    static jsi::Value toJSI(jsi::Runtime& runtime, const ${cppType}& value);
    static bool canConvert(jsi::Runtime& runtime, const jsi::Value& value);
  };

} // namespace margelo::nitro
`.trim(),
    },
    {
      name: `${converterName}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${converterName}.cpp`)}

#include "../bridge/${converterName}.hpp"
#include "${getUmbrellaHeaderName()}"
${(converter.includes ?? []).join('\n')}

namespace margelo::nitro {

  ${cppType} JSIConverter<${cppType}>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
    ${indent(fromJSIBody, '    ')}
  }

  jsi::Value JSIConverter<${cppType}>::toJSI(jsi::Runtime& runtime, const ${cppType}& value) {
    ${indent(toJSIBody, '    ')}
  }

  bool JSIConverter<${cppType}>::canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    ${indent(canConvertBody, '    ')}
  }

} // namespace margelo::nitro
`.trim(),
    },
  ]
}
