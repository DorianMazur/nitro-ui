import NitroModulesAppleSwift
import UIKit

class HybridViewController: HybridViewControllerSpec, ViewController {
  let viewController = UIViewController()
  
  var view: any HybridViewSpec {
    return HybridView(view: viewController.view)
  }
}
