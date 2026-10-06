import { NitroConfig } from '../../config/NitroConfig.js'
import { indent } from '../../utils.js'
import { createFileMetadataString } from '../helpers.js'
import type { SourceFile } from '../SourceFile.js'
import type { SwiftInlineCallbackType } from './types/SwiftInlineCallbackType.js'

export function createSwiftInlineCallbackBridge(
  type: SwiftInlineCallbackType
): SourceFile[] {
  const name = type.specializationName
  const namespace = NitroConfig.current.getSwiftBridgeNamespace('swift')
  const argumentsSwift = type.parameters.map((parameter, index) => ({
    parameter,
    argument: parameter.fromSwift(
      type.parameters.length === 1 ? 'arguments' : `arguments.${index}`
    ),
  }))
  let body: string
  if (!type.needsAdapter) {
    const args = argumentsSwift.map(({ argument }) => argument)
    body = `return ${type.returnType.toSwift(`__call(${args.join(', ')})`)}`
  } else {
    const args = [
      'self',
      ...argumentsSwift.map(({ parameter, argument }) =>
        parameter.canImportFromCpp ? argument : parameter.escapedName
      ),
    ]
    if (type.needsResultPointer) {
      const resultType = type.returnType.getCode('swift')
      args.push('result.baseAddress!')
      body = `
return withUnsafeTemporaryAllocation(of: ${resultType}.self, capacity: 1) { (result: UnsafeMutableBufferPointer<${resultType}>) -> Return in
  bridge.call_${name}(${args.join(', ')})
  let value = result.baseAddress!.move()
  return ${type.returnType.toSwift('value')}
}
`.trim()
    } else {
      body = `return ${type.returnType.toSwift(`bridge.call_${name}(${args.join(', ')})`)}`
    }
    for (const { parameter, argument } of argumentsSwift.toReversed()) {
      if (parameter.canImportFromCpp) continue
      body = `
return withUnsafePointer(to: ${argument}) { (${parameter.escapedName}: UnsafePointer<${parameter.getCode('swift')}>) -> Return in
  ${indent(body, '  ')}
}
`.trim()
    }
  }
  return [
    {
      name: `${name}.swift`,
      language: 'swift',
      platform: 'ios',
      subdirectory: [],
      content: `
${createFileMetadataString(`${name}.swift`)}

import NitroModulesAppleSwift
import CxxStdlib
import ${NitroConfig.current.getIosModuleName()}AppleCxx

public typealias ${name} = ${namespace}.${name}

extension ${name}: InlineCallback {
  public typealias Arguments = (${type.type.parameters.map((p) => p.getCode('swift')).join(', ')})
  public typealias Return = ${type.type.returnType.getCode('swift')}
  public typealias Escaped = ${type.escapedType.specializationName}
  private typealias bridge = ${namespace}

  public borrowing func callAsFunction(_ arguments: Arguments) -> Return {
    ${indent(body, '    ')}
  }
}
`.trim(),
    },
  ]
}
