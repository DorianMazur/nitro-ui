import NitroModulesAppleSwift
import UIKit

class HybridWindow: HybridWindowSpec, Window {
  let window: UIWindow
  private var launchScreen: UIViewController?
  private var isHidingLaunchScreen = false
  var screen: any HybridScreenSpec {
    return HybridScreen(screen: window.screen)
  }
  
  init(window: UIWindow) {
    self.window = window
  }
  
  func makeKeyAndVisible() throws {
    window.makeKeyAndVisible()
  }

  func showLaunchScreen(storyboardName: String) throws {
    if launchScreen != nil { return }
    let bundle = Bundle.main
    guard bundle.path(forResource: storyboardName, ofType: "storyboardc") != nil else {
      throw RuntimeError("Launch storyboard \(storyboardName) was not found")
    }
    let storyboard = UIStoryboard(name: storyboardName, bundle: bundle)
    guard let controller = storyboard.instantiateInitialViewController(), let view = controller.view else {
      throw RuntimeError("Launch storyboard requires an initial view controller")
    }
    view.frame = window.bounds
    view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
    view.layer.zPosition = .greatestFiniteMagnitude
    window.addSubview(view)
    launchScreen = controller
  }

  func hideLaunchScreen() throws {
    guard let controller = launchScreen, let view = controller.view, isHidingLaunchScreen == false else { return }
    isHidingLaunchScreen = true
    UIView.animate(withDuration: 0.1, animations: {
      view.alpha = 0
    }, completion: { [weak self] _ in
      view.removeFromSuperview()
      self?.launchScreen = nil
      self?.isHidingLaunchScreen = false
    })
  }
}
