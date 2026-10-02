import type { Autolinking } from './Autolinking.js'
import type { SourceFile } from '../syntax/SourceFile.js'
import { createHybridObjectIntializer } from './ios/createHybridObjectInitializer.js'
import { createPodspecRubyExtension } from './ios/createPodspecRubyExtension.js'
import { createSwiftCxxBridge } from './ios/createSwiftCxxBridge.js'
import { createSwiftUmbrellaHeader } from './ios/createSwiftUmbrellaHeader.js'

interface IOSAutolinking extends Autolinking {}

export function createIOSAutolinking(files: SourceFile[]): IOSAutolinking {
  const podspecExtension = createPodspecRubyExtension()
  const swiftCxxBridge = createSwiftCxxBridge(files)
  const swiftUmbrellaHeader = createSwiftUmbrellaHeader()
  const hybridObjectInitializer = createHybridObjectIntializer()

  return {
    platform: 'ios',
    sourceFiles: [
      podspecExtension,
      ...swiftCxxBridge,
      swiftUmbrellaHeader,
      ...hybridObjectInitializer,
    ],
  }
}
