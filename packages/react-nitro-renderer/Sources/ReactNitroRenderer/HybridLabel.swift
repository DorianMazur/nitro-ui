import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

class HybridLabel: HybridLabelSpec, View {
  #if os(macOS)
  let view = NSTextField(labelWithString: "")
  var text: String? {
    get {
      return view.stringValue
    }
    set {
      view.stringValue = newValue ?? ""
    }
  }
  #else
  let view = UILabel()
  var text: String? {
    get {
      return view.text
    }
    set {
      view.text = newValue
    }
  }
  #endif
}
