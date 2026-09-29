import UIKit
#if DEBUG
import ReactNitroDev
#endif

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  private var mountedRootVersion = 0

  func mountRoot(in scene: UIWindowScene) {
    guard let registration = (UIApplication.shared.delegate as? AppDelegate)?.rootRegistration,
          registration.version != mountedRootVersion else { return }

    do {
      let window = try registration.makeWindow(scene)
      self.window = window
      mountedRootVersion = registration.version
      window.makeKeyAndVisible()
    } catch {
      print("Failed to create root window:", error)
    }
  }

  func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
    guard let windowScene = scene as? UIWindowScene else { return }
    #if DEBUG
    DevLauncher.bind(to: windowScene)
    #endif
    mountRoot(in: windowScene)
  }

  func sceneDidBecomeActive(_ scene: UIScene) {
    #if DEBUG
    if let windowScene = scene as? UIWindowScene { DevLauncher.bind(to: windowScene) }
    #endif
  }

  func sceneDidDisconnect(_ scene: UIScene) {
    #if DEBUG
    if let windowScene = scene as? UIWindowScene { DevLauncher.unbind(from: windowScene) }
    #endif
    window = nil
    mountedRootVersion = 0
  }
}
