import { indent } from '../../utils.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftVariantType } from './types/SwiftVariantType.js'
import { createSwiftJSIConverter } from './SwiftJSIConverter.js'

export function createSwiftVariant(type: SwiftVariantType): SourceFile[] {
  const variant = type.type
  const typename = variant.getAliasName('swift')
  const cases = variant.cases
    .map(([label, v]) => {
      const type = v.getCode('swift')
      return `case ${label}(${type})`
    })
    .join('\n')
  const asCases = variant.cases
    .map(([label]) => {
      return `case .${label}(let value): return value as? T`
    })
    .join('\n')

  const jsSignature = variant.variants.map((t) => t.kind).join(' | ')

  const extraImports = variant.variants
    .flatMap((t) => t.getRequiredImports('swift'))
    .map((i) => `import ${i.name}`)
    .filter(isNotDuplicate)

  const code = `
${createFileMetadataString(`${typename}.swift`)}

${extraImports.join('\n')}

/**
 * A Swift enum with associated values representing a Variant/Union type.
 * JS type: \`${jsSignature}\`
 */
@frozen
public enum ${typename} {
  ${indent(cases, '  ')}
}

public extension ${typename} {
  func asType<T>(_ type: T.Type = T.self) -> T? {
    switch self {
      ${indent(asCases, '      ')}
    }
  }
  func isType<T>(_ type: T.Type = T.self) -> Bool {
    return self.asType(type) != nil
  }
}

// Swift's C++ header cannot export enum cases containing imported C++ values yet.
// Keep the payload private to Swift until Variant JSI conversion is implemented.
@_expose(Cxx)
public struct ${typename}_cxx {
  let value: ${typename}

  init(_ value: ${typename}) {
    self.value = value
  }
}
  `.trim()

  const swiftFile: SourceFile = {
    content: code,
    language: 'swift',
    name: `${typename}.swift`,
    platform: 'ios',
    subdirectory: [],
  }

  const failure =
    'throw std::runtime_error("Variant JSI conversion is not yet implemented");'
  return [
    swiftFile,
    ...createSwiftJSIConverter({
      name: type.name,
      cppType: type.getCode('c++'),
      forwardDeclaration: type.forwardDeclaration,
      fromJSI: failure,
      toJSI: failure,
      canConvert: failure,
    }),
  ]
}
