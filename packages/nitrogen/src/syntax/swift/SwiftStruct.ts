import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { StructType } from '../types/StructType.js'
import { fromSwift, toSwift } from './SwiftType.js'
import { isSwiftTypeSupported, wrapSwiftType } from './wrapSwiftType.js'

export function createSwiftStructBridge(type: StructType): SourceFile {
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
    .map((p) => `${p.escapedName}: ${toSwift(wrapSwiftType(p), p.escapedName)}`)
    .join(', ')
  const accessors = type.properties.map(
    (p) =>
      `public func get_${p.escapedName}() -> ${wrapSwiftType(p).getCode('swift')} { ${isSwiftTypeSupported(p) ? `return ${fromSwift(wrapSwiftType(p), `self.${p.escapedName}`)}` : 'fatalError("This field is not yet supported by Swift interop")'} }`
  )
  const imports = type.properties
    .flatMap((p) => p.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
  return {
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

  public static func fromInterop(${interopParams}) -> Self {
    ${isSwiftTypeSupported(type) ? `return Self(${interopValues})` : 'fatalError("This struct is not yet supported by Swift interop")'}
  }
  ${indent(accessors.join('\n'), '  ')}
}
`,
  }
}
