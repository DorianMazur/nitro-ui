import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

class HybridView: HybridViewSpec, View {
  let view: PlatformView
  
  override init() {
    #if os(macOS)
    self.view = FlippedView()
    #else
    self.view = UIView()
    #endif
  }
  
  init(view: PlatformView) {
    self.view = view
  }
}
