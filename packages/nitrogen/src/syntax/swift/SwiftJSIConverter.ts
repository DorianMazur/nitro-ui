import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'

interface Converter {
  name: string
  cppType: string
  forwardDeclaration: string
  fromJSI: string
  toJSI: string
  canConvert: string
  includes?: string[]
}

/** Shared file layout; each Swift type supplies its own converter implementation. */
export function createSwiftJSIConverter(converter: Converter): SourceFile[] {
  const name = `JSIConverter+${converter.name}`
  const { cppType, forwardDeclaration, fromJSI, toJSI, canConvert } = converter
  return [
    {
      name: `${name}.hpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      directory: 'bridge',
      content: `
${createFileMetadataString(`${name}.hpp`)}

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
`,
    },
    {
      name: `${name}.cpp`,
      language: 'c++',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${name}.cpp`)}

#include "../bridge/${name}.hpp"
#include "${getUmbrellaHeaderName()}"
${(converter.includes ?? []).join('\n')}

namespace margelo::nitro {

  ${cppType} JSIConverter<${cppType}>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
    ${indent(fromJSI, '    ')}
  }

  jsi::Value JSIConverter<${cppType}>::toJSI(jsi::Runtime& runtime, const ${cppType}& value) {
    ${indent(toJSI, '    ')}
  }

  bool JSIConverter<${cppType}>::canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    ${indent(canConvert, '    ')}
  }

} // namespace margelo::nitro
`,
    },
  ]
}
