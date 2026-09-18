import NitroModulesAppleSwift
import UIKit

class HybridView: HybridViewSpec, View {
  let view: UIView
  
  override init() {
    self.view = UIView()
  }
  
  init(view: UIView) {
    self.view = view
  }
}
