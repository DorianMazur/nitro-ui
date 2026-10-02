import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftRecordType } from './types/SwiftRecordType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

export function createSwiftRecordBridge(type: SwiftRecordType): SourceFile[] {
  const name = type.name
  const key = type.keyType
  const value = type.valueType
  const dictionary = type.type.getCode('swift')
  const imports = type.type
    .getRequiredImports('swift')
    .map((i) => `import ${i.name}`)
  imports.push(
    'import NitroModulesAppleSwift',
    'import CxxStdlib',
    `import ${NitroConfig.current.getIosModuleName()}AppleCxx`
  )
  const enumerateBody = `guard let entry = iterator.next() else {
  return false
}
key = ${key.fromSwift('entry.key')}
value = ${value.fromSwift('entry.value')}
return true`
  const swiftFile: SourceFile = {
    name: `${name}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${name}.swift`)}

${imports.filter(isNotDuplicate).join('\n')}

@_expose(Cxx)
public struct ${name} {
  private var storage: ${dictionary}
  public var dictionary: ${dictionary} { storage }

  public init(_ dictionary: ${dictionary}) {
    self.storage = dictionary
  }
  public init(minimumCapacity: Int) {
    self.storage = .init(minimumCapacity: minimumCapacity)
  }

  public mutating func set(key: ${key.getCode('swift')}, value: ${value.getCode('swift')}) {
    storage[${key.toSwift('key')}] = ${value.toSwift('value')}
  }

  public func makeCursor() -> Cursor {
    return Cursor(storage)
  }

  public struct Cursor {
    private var iterator: ${dictionary}.Iterator

    fileprivate init(_ dictionary: ${dictionary}) {
      self.iterator = dictionary.makeIterator()
    }

    public mutating func next(key: inout ${key.getCode('swift')}, value: inout ${value.getCode('swift')}) -> Bool {
      ${indent(enumerateBody, '      ')}
    }
  }
}
`,
  }
  const converter = `SwiftDictionaryJSIConverter<${type.getCode('c++')}, ${key.getCode('c++')}, ${value.getCode('c++')}>`
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name,
      cppType: type.getCode('c++'),
      forwardDeclaration: type.forwardDeclaration,
      includes: [
        '#include <NitroModulesSwiftBridge/JSIConverter+SwiftDictionary.hpp>',
      ],
      fromJSI: `return ${converter}::fromJSI(runtime, value);`,
      toJSI: `return ${converter}::toJSI(runtime, value);`,
      canConvert: `return ${converter}::canConvert(runtime, value);`,
    }),
  ]
}
