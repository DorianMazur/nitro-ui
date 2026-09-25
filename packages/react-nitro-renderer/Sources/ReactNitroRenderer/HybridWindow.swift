import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

class HybridWindow: HybridWindowSpec, Window {
  let window: PlatformWindow
  var screen: any HybridScreenSpec {
    #if os(macOS)
    return HybridScreen(screen: window.screen ?? NSScreen.main)
    #else
    return HybridScreen(screen: window.screen)
    #endif
  }
  
  init(window: PlatformWindow) {
    self.window = window
  }
  
  func makeKeyAndVisible() throws {
    #if os(macOS)
    window.makeKeyAndOrderFront(nil)
    #else
    window.makeKeyAndVisible()
    #endif
  }
}
