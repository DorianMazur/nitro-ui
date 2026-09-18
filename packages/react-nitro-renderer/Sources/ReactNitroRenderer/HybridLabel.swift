import NitroModulesAppleSwift
import UIKit

class HybridLabel: HybridLabelSpec, View {
  let view = UILabel()
  var text: String? {
    get {
      return view.text
    }
    set {
      view.text = newValue
    }
  }
}
