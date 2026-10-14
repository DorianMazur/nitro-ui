import { createSwiftConverter, getSwiftConverter } from './SwiftConverter.js'
import { capitalizeName, indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { NamedType } from '../types/Type.js'
import type { SwiftStructType } from './types/SwiftStructType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'
import { getImportsCode } from '../getImportCode.js'
import { getSwiftImports } from './getSwiftImports.js'
import { SWIFT_RESULT_STORAGE } from './SwiftMethodHelpers.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { SwiftBorrowedPointerType } from './types/SwiftBorrowedPointerType.js'
import { SwiftOutPointerType } from './types/SwiftOutPointerType.js'
import type { SwiftType } from './types/SwiftType.js'

interface SwiftStructProperty {
  native: NamedType
  type: SwiftType
  accessorName: string
  /** How the Swift initializer exported to C++ takes the property. */
  parameterType: SwiftType
  /** How the Swift accessor exported to C++ returns the property. */
  returnType: SwiftType
}

interface CppPropertyRead {
  property: SwiftStructProperty
  /** Copies the property out of Swift before `value` is used. */
  copyCode?: string
  value: string
}

interface CppToSwiftStructOptions {
  /** The C++ name of the Swift struct. */
  swiftStructType: string
  properties: SwiftStructProperty[]
  storage: SwiftOutPointerType
  /** C++ code that creates the Swift value of a property. */
  getValue: (property: SwiftStructProperty) => string
}

/** Whether the Swift initializer exported to C++ borrows any property through a pointer. */
function borrowsProperties(properties: SwiftStructProperty[]): boolean {
  return properties.some(
    ({ parameterType }) => parameterType instanceof SwiftBorrowedPointerType
  )
}

/** C++ code that returns a new Swift struct. */
function createCppToSwiftStruct({
  swiftStructType,
  properties,
  storage,
  getValue,
}: CppToSwiftStructOptions): string {
  if (!borrowsProperties(properties)) {
    const initializerArguments = properties.map(getValue)
    return `return ${swiftStructType}::init_cxx(${initializerArguments.join(', ')});`
  }
  // Convert every property before borrowing, so C++ exceptions never unwind through Swift.
  const conversions = properties.map(
    (property) => `auto __${property.native.escapedName} = ${getValue(property)};`
  )
  // Borrowed pointers shadow the values they point to.
  const initializerArguments = properties.map(
    ({ native }) => `__${native.escapedName}`
  )
  const getInitializeCode = (pointer: string): string => {
    const storageArguments = [...initializerArguments, pointer]
    let initializeCode = `${swiftStructType}::initialize_cxx(${storageArguments.join(', ')});`
    for (const { native, parameterType } of properties.toReversed()) {
      if (parameterType instanceof SwiftBorrowedPointerType) {
        const name = `__${native.escapedName}`
        initializeCode = parameterType.borrow('c++', {
          value: name,
          pointer: name,
          body: initializeCode,
        })
      }
    }
    return initializeCode
  }
  const swiftValue = storage.allocate('c++', {
    storage: 'result',
    body: getInitializeCode,
  })
  return `
${conversions.join('\n')}
return ${swiftValue};
`.trim()
}

export function createSwiftStructBridge(
  swiftType: SwiftStructType
): SourceFile[] {
  const structType = swiftType.type
  // Swift leaves members out of its C++ header when their signatures use a type
  // it cannot export, e.g. AnyJSON from NitroModulesAppleSwift. Those properties
  // cross through pointers, and C++ initializes the struct in Swift storage.
  const storage = new SwiftOutPointerType(swiftType)
  const properties = structType.properties.map(
    (property): SwiftStructProperty => {
      const type = wrapSwiftType(property)
      let parameterType: SwiftType
      let returnType: SwiftType
      if (type.canExportToCpp) {
        parameterType = type
        returnType = type
      } else {
        parameterType = new SwiftBorrowedPointerType(type)
        returnType = new SwiftOutPointerType(type)
      }
      return {
        native: property,
        type: type,
        accessorName: capitalizeName(property.escapedName),
        parameterType: parameterType,
        returnType: returnType,
      }
    }
  )
  const swiftProperties = structType.properties.map(
    (p) => `public let ${p.escapedName}: ${p.getCode('swift', { context: 'property' })}`
  )
  const swiftInitializerParameters = structType.properties
    .map((p) => `${p.escapedName}: ${p.getCode('swift', { context: 'property' })}`)
    .join(', ')
  const swiftPropertyInitializers = structType.properties.map(
    (p) => `self.${p.escapedName} = ${p.escapedName}`
  )
  const swiftBridgeInitializerParameters = properties.map(
    ({ native, parameterType }) =>
      `_ ${native.escapedName}: ${parameterType.getCode('swift', { context: 'property' })}`
  )
  const swiftBridgeInitializerArguments = properties
    .map(
      ({ native, parameterType }) =>
        `${native.escapedName}: ${parameterType.toSwift(native.escapedName)}`
    )
    .join(', ')
  let swiftBridgeInitializer: string
  if (!borrowsProperties(properties)) {
    swiftBridgeInitializer = `
@_spi(NitroCxx)
public static func init_cxx(${swiftBridgeInitializerParameters.join(', ')}) -> Self {
  return Self(${swiftBridgeInitializerArguments})
}
`.trim()
  } else {
    const storageType = storage.getCode('swift', { context: 'parameter' })
    const swiftStorageParameters = [
      ...swiftBridgeInitializerParameters,
      `${SWIFT_RESULT_STORAGE}: ${storageType}`,
    ]
    const initializeCode = storage.initialize(
      'swift',
      SWIFT_RESULT_STORAGE,
      `Self(${swiftBridgeInitializerArguments})`
    )
    swiftBridgeInitializer = `
@_spi(NitroCxx)
public static func initialize_cxx(${swiftStorageParameters.join(', ')}) {
  ${initializeCode}
}
`.trim()
  }
  const swiftBridgeGetters = properties.map(
    ({ native, accessorName, returnType }) => {
      const swiftValue = returnType.fromSwift(`self.${native.escapedName}`)
      if (returnType instanceof SwiftOutPointerType) {
        const storageType = returnType.getCode('swift', {
          context: 'parameter',
        })
        const copyCode = returnType.initialize(
          'swift',
          SWIFT_RESULT_STORAGE,
          swiftValue
        )
        return `
@_spi(NitroCxx)
public borrowing func copy${accessorName}_cxx(${SWIFT_RESULT_STORAGE}: ${storageType}) {
  ${copyCode}
}
`.trim()
      }
      return `
@_spi(NitroCxx)
public borrowing func get${accessorName}_cxx() -> ${returnType.getCode('swift', { context: 'return' })} {
  return ${swiftValue}
}
`.trim()
    }
  )
  const swiftImports = getImportsCode([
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
public struct ${structType.structName} {
  ${indent(swiftProperties.join('\n'), '  ')}

  public init(${swiftInitializerParameters}) {
    ${indent(swiftPropertyInitializers.join('\n'), '    ')}
  }

  ${indent(swiftBridgeInitializer, '  ')}

  ${indent(swiftBridgeGetters.join('\n\n'), '  ')}
}
`.trim(),
  }

  // Both converters read properties from a Swift struct named `value`.
  const cppPropertyReads = properties.map(
    (property): CppPropertyRead => {
      const { native, accessorName, returnType } = property
      if (returnType instanceof SwiftOutPointerType) {
        const swiftValue = returnType.allocate('c++', {
          storage: 'result',
          body: (pointer) => `value.copy${accessorName}_cxx(${pointer});`,
        })
        return {
          property: property,
          copyCode: `auto __${native.escapedName} = ${swiftValue};`,
          value: `__${native.escapedName}`,
        }
      }
      return { property: property, value: `value.get${accessorName}_cxx()` }
    }
  )
  const cppPropertyCopies = cppPropertyReads.flatMap(
    ({ copyCode }) => copyCode ?? []
  )

  const cppStructType = swiftType.getCode('c++', { context: 'value' })
  const getJSIPropertyValue = ({ native, type }: SwiftStructProperty): string =>
    `JSIConverter<${type.getCode('c++', { context: 'type-argument' })}>::fromJSI(runtime, object.getProperty(runtime, PropNameIDCache::get(runtime, "${native.name}")))`
  const cppPropertyConversions = cppPropertyReads.map(
    ({ property, value }) =>
      `object.setProperty(runtime, PropNameIDCache::get(runtime, "${property.native.name}"), JSIConverter<${property.type.getCode('c++', { context: 'type-argument' })}>::toJSI(runtime, ${value}));`
  )
  const cppPropertyChecks = swiftType.properties.map(
    (p) =>
      `JSIConverter<${p.getCode('c++', { context: 'type-argument' })}>::canConvert(runtime, object.getProperty(runtime, PropNameIDCache::get(runtime, "${p.name}")))`
  )
  const jsToSwiftStructCode = createCppToSwiftStruct({
    swiftStructType: cppStructType,
    properties: properties,
    storage: storage,
    getValue: getJSIPropertyValue,
  })
  const jsToSwiftConverterCode = `
auto object = value.asObject(runtime);
${jsToSwiftStructCode}
`.trim()
  const swiftToJSConverterCode = `
${cppPropertyCopies.join('\n')}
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
  const cppInitializerValues = cppPropertyReads.map(
    ({ property, value }) =>
      `${getSwiftConverter(property.native)}::fromSwift(${value})`
  )
  const getSwiftPropertyValue = ({ native }: SwiftStructProperty): string =>
    `${getSwiftConverter(native)}::toSwift(value.${native.escapedName})`
  const swiftToCppConverterCode = `
${cppPropertyCopies.join('\n')}
return ${cppNativeStructType}(${cppInitializerValues.join(', ')});
`.trim()
  const cppToSwiftConverterCode = createCppToSwiftStruct({
    swiftStructType: 'SwiftType',
    properties: properties,
    storage: storage,
    getValue: getSwiftPropertyValue,
  })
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
