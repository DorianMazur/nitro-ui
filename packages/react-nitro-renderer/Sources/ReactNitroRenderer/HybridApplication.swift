import NitroModulesAppleSwift
import UIKit

final class HybridApplication: HybridApplicationSpec {
  func registerRoot(onSceneCreated: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>) throws {
    guard let appDelegate = UIApplication.shared.delegate as? any RootHostingAppDelegate else {
      throw RuntimeError("AppDelegate must implement RootHostingAppDelegate to register a root window.")
    }
    appDelegate.registerRoot { scene in
      let hybridScene = HybridWindowScene(scene: scene)
      let hybridWindow = onSceneCreated.callSync(hybridScene)
      guard let window = hybridWindow as? any Window else {
        throw RuntimeError("Returned HybridWindow is not a Window.")
      }
      return window.window
    }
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
    
    let window = UIWindow(windowScene: scene.scene)
    window.rootViewController = viewController.viewController
    return HybridWindow(window: window)
  }
  
  func reloadRuntime() throws {
    guard let reloadableRuntime = UIApplication.shared.delegate as? any RuntimeReloadableAppDelegate else {
      throw RuntimeError("Failed to reload Runtime - The main `AppDelegate` does not implement `RuntimeReloadableAppDelegate`!")
    }
    reloadableRuntime.reloadRuntime()
  }
}
