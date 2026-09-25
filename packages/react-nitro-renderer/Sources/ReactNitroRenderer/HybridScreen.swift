import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

final class HybridScreen: HybridScreenSpec {
  #if os(macOS)
  // A window has no screen until it is on one.
  private let screen: NSScreen?

  var size: Size {
    return Size(width: Double(screen?.frame.width ?? 0), height: Double(screen?.frame.height ?? 0))
  }
  var displayScale: Double {
    return Double(screen?.backingScaleFactor ?? 1)
  }
  var brightness: Double {
    // macOS has no public brightness API.
    return 1
  }

  init(screen: NSScreen?) {
    self.screen = screen
  }
  #else
  private let screen: UIScreen

  var size: Size {
    return Size(width: screen.bounds.width, height: screen.bounds.height)
  }
  var displayScale: Double {
    return screen.scale
  }
  var brightness: Double {
    return screen.brightness
  }
  
  init(screen: UIScreen) {
    self.screen = screen
  }
  #endif
}
