import UIKit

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
    mountRoot(in: windowScene)
  }

  func sceneDidDisconnect(_ scene: UIScene) {
    window = nil
    mountedRootVersion = 0
  }
}
