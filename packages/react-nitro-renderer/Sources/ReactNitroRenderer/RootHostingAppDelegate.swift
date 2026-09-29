import UIKit

/// Owns the JavaScript root callback for the lifetime of the app's runtime.
public protocol RootHostingAppDelegate: AnyObject {
  func registerRoot(_ makeWindow: @escaping (UIWindowScene) throws -> UIWindow)
}
