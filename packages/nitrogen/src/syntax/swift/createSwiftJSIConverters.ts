import { NitroConfig } from '../../config/NitroConfig.js'
import { getUmbrellaHeaderName } from '../../autolinking/ios/createSwiftUmbrellaHeader.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { StructType } from '../types/StructType.js'
import { RecordType } from '../types/RecordType.js'
import { EnumType } from '../types/EnumType.js'
import { getTypeAs } from '../types/getTypeAs.js'
import { getSwiftTypes } from './getSwiftTypes.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { getHybridObjectBridgeNames } from './SwiftHybridObjectHelpers.js'

export function getSwiftJSIConverterHeaderName(): string {
  return `${NitroConfig.current.getIosModuleName()}-Swift-JSIConverters.hpp`
}

export function createSwiftJSIConverters(): SourceFile[] {
  const name = getSwiftJSIConverterHeaderName()
  const declarations: string[] = []
  const definitions: string[] = []
  for (const original of getSwiftTypes()) {
    if (!['hybrid-object', 'struct', 'record', 'enum'].includes(original.kind))
      continue
    const type = wrapSwiftType(original)
    const cpp = type.getCode('c++')
    let from: string
    let to: string
    let check: string
    switch (original.kind) {
      case 'hybrid-object': {
        const hybrid = getTypeAs(original, HybridObjectType)
        const bridge = `${NitroConfig.current.getSwiftBridgeNamespace('c++')}::${getHybridObjectBridgeNames(hybrid).get}`
        const converter = `JSIConverter<${hybrid.getCode('c++', { fullyQualified: true })}>`
        from = `return ${cpp}::fromUnsafe(${bridge}(${converter}::fromJSI(runtime, value)));`
        to = `auto wrapper = value; return ${converter}::toJSI(runtime, wrapper.getCxxPart());`
        check = `return ${converter}::canConvert(runtime, value);`
        break
      }
      case 'enum': {
        const enumType = getTypeAs(original, EnumType)
        const enumCpp = enumType.getCode('c++', { fullyQualified: true })
        from = `return ${cpp}::init(static_cast<int32_t>(JSIConverter<${enumCpp}>::fromJSI(runtime, value)));`
        to = `return JSIConverter<${enumCpp}>::toJSI(runtime, static_cast<${enumCpp}>(value.getRawValue()));`
        check = `return JSIConverter<${enumCpp}>::canConvert(runtime, value);`
        break
      }
      case 'record': {
        const record = getTypeAs(original, RecordType)
        const converter = `SwiftDictionaryJSIConverter<${cpp}, ${wrapSwiftType(record.keyType).getCode('c++')}, ${wrapSwiftType(record.valueType).getCode('c++')}>`
        from = `return ${converter}::fromJSI(runtime, value);`
        to = `return ${converter}::toJSI(runtime, value);`
        check = `return ${converter}::canConvert(runtime, value);`
        break
      }
      case 'struct': {
        const struct = getTypeAs(original, StructType)
        const params = struct.properties.map(
          (p) =>
            `JSIConverter<${wrapSwiftType(p).getCode('c++')}>::fromJSI(runtime, object.getProperty(runtime, "${p.name}"))`
        )
        from = `auto object = value.asObject(runtime);\n  return ${cpp}::fromInterop(${params.join(', ')});`
        to = `jsi::Object object(runtime);\n  ${struct.properties.map((p) => `object.setProperty(runtime, "${p.name}", JSIConverter<${wrapSwiftType(p).getCode('c++')}>::toJSI(runtime, value.get_${p.escapedName}()));`).join('\n  ')}\n  return object;`
        check = `if (!value.isObject()) return false;\n  auto object = value.getObject(runtime);\n  if (!isPlainObject(runtime, object)) return false;\n  return ${struct.properties.map((p) => `JSIConverter<${wrapSwiftType(p).getCode('c++')}>::canConvert(runtime, object.getProperty(runtime, "${p.name}"))`).join(' && ')};`
        break
      }
      default:
        continue
    }
    declarations.push(`template <> struct JSIConverter<${cpp}> {
  static ${cpp} fromJSI(jsi::Runtime& runtime, const jsi::Value& value);
  static jsi::Value toJSI(jsi::Runtime& runtime, const ${cpp}& value);
  static bool canConvert(jsi::Runtime& runtime, const jsi::Value& value);
};`)
    definitions.push(`${cpp} JSIConverter<${cpp}>::fromJSI(jsi::Runtime& runtime, const jsi::Value& value) { ${from} }
jsi::Value JSIConverter<${cpp}>::toJSI(jsi::Runtime& runtime, const ${cpp}& value) { ${to} }
bool JSIConverter<${cpp}>::canConvert(jsi::Runtime& runtime, const jsi::Value& value) { ${check} }`)
  }
  return [
    {
      name,
      language: 'c++',
      platform: 'ios',
      subdirectory: ['c++'],
      content: `
${createFileMetadataString(name)}
#pragma once
#include <NitroModulesCxx/JSIConverter.hpp>

namespace margelo::nitro {
${declarations.join('\n')}
}
`,
    },
    {
      name: name.replace('.hpp', '.cpp'),
      language: 'c++',
      platform: 'ios',
      subdirectory: ['c++'],
      content: `
${createFileMetadataString(name.replace('.hpp', '.cpp'))}
#include "${getUmbrellaHeaderName()}"
#include <NitroModulesSwiftBridge/JSIConverter+SwiftDictionary.hpp>

namespace margelo::nitro {
${definitions.join('\n\n')}
}
`,
    },
  ]
}
