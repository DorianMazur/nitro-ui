import ReactNitroDev
@_spi(LocalDemo) import ReactNitroNavigation
import ReactNitroRuntime
import UIKit

@main
final class AppDelegate: ReactNitroAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    if Bundle.main.bundleIdentifier == "com.margelo.React-Nitro-Shop" {
      TabBarControllerFactory.makeController = { ShopTabBarController() }
    }
    ShopStartupRequest.configureFeedSession()
    let prefetchOnLaunch = Bundle.main.object(forInfoDictionaryKey: "ShopStartupPrefetch") as? String
    if prefetchOnLaunch == "YES" || CommandLine.arguments.contains("--shop-startup-prefetch") {
      do {
        try ShopStartupRequest.start()
      } catch {
        preconditionFailure("Could not start Shop catalog prefetch: \(error)")
      }
    }
    registerDevLoader()
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
