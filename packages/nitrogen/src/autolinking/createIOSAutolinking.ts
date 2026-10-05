import type { Autolinking } from './Autolinking.js'
import type { SourceFile } from '../syntax/SourceFile.js'
import { createHybridObjectIntializer } from './ios/createHybridObjectInitializer.js'
import { createPodspecRubyExtension } from './ios/createPodspecRubyExtension.js'
import { createSwiftCxxBridge } from './ios/createSwiftCxxBridge.js'
import { createSwiftUmbrellaHeader } from './ios/createSwiftUmbrellaHeader.js'
import { NitroConfig } from '../config/NitroConfig.js'
import { createFileMetadataString } from '../syntax/helpers.js'

interface IOSAutolinking extends Autolinking {}

export function createIOSAutolinking(files: SourceFile[]): IOSAutolinking {
  const swiftCppImports = files
    .filter((f) => f.platform === 'ios' && f.language === 'swift')
    .flatMap((f) => f.requiredImports ?? [])
    .filter((i) => i.language === 'c++')
  const podspecExtension = createPodspecRubyExtension(files, swiftCppImports)
  const swiftCxxBridge = createSwiftCxxBridge(swiftCppImports)
  const swiftUmbrellaHeader = createSwiftUmbrellaHeader()
  const hybridObjectInitializer = createHybridObjectIntializer()
  const swiftBridgeModuleMap: SourceFile = {
    name: 'module.modulemap',
    language: 'c++',
    platform: 'ios',
    subdirectory: ['c++'],
    content: `
${createFileMetadataString('module.modulemap')}

// Headers used by Swift belong to the AppleCxx module.
// This implementation target must not claim them through an umbrella directory.
module ${NitroConfig.current.getIosModuleName()}SwiftBridge {
  requires cplusplus
}
`.trim(),
  }

  return {
    platform: 'ios',
    sourceFiles: [
      podspecExtension,
      ...swiftCxxBridge,
      swiftUmbrellaHeader,
      swiftBridgeModuleMap,
      ...hybridObjectInitializer,
    ],
  }
}
