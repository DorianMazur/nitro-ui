import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

final class HybridWindowScene: HybridWindowSceneSpec, WindowScene {
  let scene: PlatformWindowScene
  
  var windows: [any HybridWindowSpec] {
    return scene.windows.map { HybridWindow(window: $0) }
  }
  
  init(scene: PlatformWindowScene) {
    self.scene = scene
  }
}
