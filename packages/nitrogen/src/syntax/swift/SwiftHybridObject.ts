import type { SwiftCxxBridge } from './SwiftCxxBridge.js'
import { getReferencedTypes } from '../getReferencedTypes.js'
import { SwiftPromiseType } from './types/SwiftPromiseType.js'
import { SwiftCallbackType } from './types/SwiftCallbackType.js'
import { createSwiftPromiseBridge } from './SwiftPromise.js'
import { createSwiftCallbackBridge } from './SwiftCallback.js'
import { wrapSwiftType } from './wrapSwiftType.js'
import { indent } from '../../utils.js'
import { getHybridObjectName } from '../getHybridObjectName.js'
import { createFileMetadataString, isNotDuplicate } from '../helpers.js'
import type { HybridObjectSpec } from '../HybridObjectSpec.js'
import type { SourceFile } from '../SourceFile.js'
import { HybridObjectType } from '../types/HybridObjectType.js'
import { createSwiftHybridObjectCxxBridge } from './SwiftHybridObjectBridge.js'

export function createSwiftHybridObject(
  spec: HybridObjectSpec,
  swiftBridges: SwiftCxxBridge[]
): SourceFile[] {
  const name = getHybridObjectName(spec.name)
  const protocolName = name.HybridTSpec
  const properties = spec.properties.map((p) => p.getCode('swift')).join('\n')
  const methods = spec.methods.map((m) => m.getCode('swift')).join('\n')
  const extraImports = [
    ...spec.properties.flatMap((p) => p.getRequiredImports('swift')),
    ...spec.methods.flatMap((m) => m.getRequiredImports('swift')),
    ...spec.baseTypes.flatMap((b) =>
      new HybridObjectType(b).getRequiredImports('swift')
    ),
  ]

  const protocolBaseClasses = ['HybridObject']
  const classBaseClasses: string[] = []
  if (spec.baseTypes.length > 0) {
    if (spec.baseTypes.length > 1) {
      throw new Error(
        `${name.T}: Inheriting from multiple HybridObject bases is not yet supported in Swift!`
      )
    }
    const base = spec.baseTypes[0]!
    const baseName = getHybridObjectName(base.name)
    protocolBaseClasses.push(`${baseName.HybridTSpec}_protocol`)
    classBaseClasses.push(`${baseName.HybridTSpec}_base`)
  }
  if (spec.isHybridView) {
    protocolBaseClasses.push('HybridView')
  }

  const hasBaseClass = classBaseClasses.length > 0
  const baseMembers: string[] = []
  baseMembers.push(`private weak var cxxWrapper: ${name.HybridTSpecCxx}? = nil`)
  if (hasBaseClass) {
    baseMembers.push(`public override init() { super.init() }`)
  } else {
    baseMembers.push(`public init() { }`)
  }
  baseMembers.push(
    `
public ${hasBaseClass ? 'override func' : 'func'} getCxxWrapper() -> ${name.HybridTSpecCxx} {
#if DEBUG
  guard self is any ${name.HybridTSpec} else {
    fatalError("\`self\` is not a \`${name.HybridTSpec}\`! Did you accidentally inherit from \`${name.HybridTSpec}_base\` instead of \`${name.HybridTSpec}\`?")
  }
#endif
  if let cxxWrapper = self.cxxWrapper {
    return cxxWrapper
  } else {
    let cxxWrapper = ${name.HybridTSpecCxx}(self as! any ${name.HybridTSpec})
    self.cxxWrapper = cxxWrapper
    return cxxWrapper
  }
}
`.trim()
  )

  const requiredImports = extraImports.map((i) => `import ${i.name}`)
  requiredImports.push('import NitroModulesAppleSwift')
  const imports = requiredImports.filter(isNotDuplicate)

  const protocolCode = `
${createFileMetadataString(`${protocolName}.swift`)}

${imports.join('\n')}

/// See \`\`${protocolName}\`\`
public protocol ${protocolName}_protocol: ${protocolBaseClasses.join(', ')} {
  // Properties
  ${indent(properties, '  ')}

  // Methods
  ${indent(methods, '  ')}
}

public extension ${protocolName}_protocol {
  /// Default implementation of \`\`HybridObject.toString\`\`
  func toString() -> String {
    return "[HybridObject ${name.T}]"
  }
}

/// See \`\`${protocolName}\`\`
open class ${protocolName}_base${classBaseClasses.length > 0 ? `: ${classBaseClasses.join(',')}` : ''} {
  ${indent(baseMembers.join('\n'), '  ')}
}

/**
 * A Swift base-protocol representing the ${spec.name} HybridObject.
 * Implement this protocol to create Swift-based instances of ${spec.name}.
 * \`\`\`swift
 * class ${name.HybridT} : ${protocolName} {
 *   // ...
 * }
 * \`\`\`
 */
public typealias ${protocolName} = ${protocolName}_protocol & ${protocolName}_base
`.trim()

  const swiftBridge = createSwiftHybridObjectCxxBridge(spec)

  const files: SourceFile[] = []
  files.push({
    content: protocolCode,
    language: 'swift',
    name: `${protocolName}.swift`,
    subdirectory: [],
    platform: 'ios',
  })
  files.push(...swiftBridge.sourceFiles)
  swiftBridges.push(swiftBridge.bridge)
  const types = [
    ...spec.properties.map((p) => p.type),
    ...spec.methods.flatMap((m) => [
      m.returnType,
      ...m.parameters.map((p) => p.type),
    ]),
    new HybridObjectType(spec),
  ]
  files.push(...types.flatMap((type) => wrapSwiftType(type).getExtraFiles()))
  for (const type of types.flatMap(getReferencedTypes).map(wrapSwiftType)) {
    if (type instanceof SwiftPromiseType) {
      swiftBridges.push(createSwiftPromiseBridge(type).bridge)
    } else if (type instanceof SwiftCallbackType) {
      swiftBridges.push(
        createSwiftPromiseBridge(type.asyncResult).bridge,
        createSwiftCallbackBridge(type).bridge
      )
    }
  }

  if (spec.isHybridView) {
    throw new Error("HybridViews aren't supported yet!")
  }

  return files
}
