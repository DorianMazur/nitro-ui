import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

class HybridApplication: HybridApplicationSpec {
  func registerRoot(onSceneCreated: @escaping (any HybridWindowSceneSpec) -> any HybridWindowSpec) throws {
    try RegisterRootCallback.registerRoot(onSceneCreated: onSceneCreated)
  }
  
  func createViewController() throws -> any HybridViewControllerSpec {
    return HybridViewController()
  }
  
  func createWindow(scene: any HybridWindowSceneSpec, viewController: any HybridViewControllerSpec) throws -> any HybridWindowSpec {
    guard let scene = scene as? any WindowScene else {
      throw RuntimeError("The given scene is not of type `WindowScene`!")
    }
    guard let viewController = viewController as? any ViewController else {
      throw RuntimeError("The given viewController is not of type `ViewController`!")
    }
    
    #if os(macOS)
    let window = NSWindow(contentViewController: viewController.viewController)
    // ARC owns the window, so AppKit must not release it again on close.
    window.isReleasedWhenClosed = false
    scene.scene.windows.append(window)
    #else
    let window = UIWindow(windowScene: scene.scene)
    window.rootViewController = viewController.viewController
    #endif
    return HybridWindow(window: window)
  }
}
