import { NitroConfig } from '../../config/NitroConfig.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { RecordType } from '../types/RecordType.js'
import { fromSwift, toSwift } from './SwiftType.js'
import { SwiftRecordType } from './types/SwiftRecordType.js'
import { isSwiftTypeSupported, wrapSwiftType } from './wrapSwiftType.js'

export function createSwiftRecordBridge(record: RecordType): SourceFile {
  const type = wrapSwiftType(record) as SwiftRecordType
  const name = type.specializationName
  const key = type.keyType
  const value = type.valueType
  const dictionary = record.getCode('swift')
  const supported = isSwiftTypeSupported(record)
  return {
    name: `${name}.swift`,
    language: 'swift',
    platform: 'ios',
    subdirectory: [],
    content: `
${createFileMetadataString(`${name}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx

@_expose(Cxx)
public struct ${name} {
  public private(set) var dictionary: ${dictionary}

  public init(_ dictionary: ${dictionary}) { self.dictionary = dictionary }
  public init(minimumCapacity: Int) { self.dictionary = .init(minimumCapacity: minimumCapacity) }

  public mutating func set(key: ${key.getCode('swift')}, value: ${value.getCode('swift')}) {
    ${supported ? `dictionary[${toSwift(key, 'key')}] = ${toSwift(value, 'value')}` : 'fatalError("This dictionary is not yet supported by Swift interop")'}
  }

  public func makeCursor() -> Cursor { return Cursor(dictionary) }

  @_expose(Cxx)
  public struct Entry {
    public let key: ${key.getCode('swift')}
    public let value: ${value.getCode('swift')}
  }

  @_expose(Cxx)
  public struct Cursor {
    private var iterator: ${dictionary}.Iterator
    fileprivate init(_ dictionary: ${dictionary}) { iterator = dictionary.makeIterator() }
    public mutating func next() -> Entry? {
      ${supported ? `guard let entry = iterator.next() else { return nil }\n      return Entry(key: ${fromSwift(key, 'entry.key')}, value: ${fromSwift(value, 'entry.value')})` : 'fatalError("This dictionary is not yet supported by Swift interop")'}
    }
  }
}
`,
  }
}
