//
//  AppDelegate.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 16.09.26.
//

import ReactNitroRuntime
import ReactNitroRenderer
#if DEBUG
import ReactNitroDev
#endif
import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, RuntimeReloadableAppDelegate, RootHostingAppDelegate {
  #if !DEBUG
  private var runtime = JSRuntime()
  #endif
  private var rootVersion = 0
  private var rootFactory: ((UIWindowScene) throws -> UIWindow)?

  var rootRegistration: (version: Int, makeWindow: (UIWindowScene) throws -> UIWindow)? {
    guard let rootFactory else { return nil }
    return (rootVersion, rootFactory)
  }

  func registerRoot(_ makeWindow: @escaping (UIWindowScene) throws -> UIWindow) {
    rootVersion += 1
    rootFactory = makeWindow
    let version = rootVersion

    // The JS callback must run after registerRoot returns to JavaScript.
    DispatchQueue.main.async {
      guard self.rootVersion == version else { return }
      for scene in UIApplication.shared.connectedScenes {
        guard let windowScene = scene as? UIWindowScene else { continue }
        (windowScene.delegate as? SceneDelegate)?.mountRoot(in: windowScene)
      }
    }
  }

  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    #if DEBUG
    DevLauncher.registerHybridObjects()
    DevSession.shared.showLauncher { [weak self] in self?.rootFactory = nil }
    #else
    runJS()
    #endif
    return true
  }

  func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    return UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
  }
  
  func reloadRuntime() {
    DispatchQueue.main.async {
      self.rootFactory = nil
      #if DEBUG
      DevSession.shared.showLauncher { [weak self] in self?.rootFactory = nil }
      #else
      self.runtime = JSRuntime()
      self.runJS()
      #endif
    }
  }

  #if !DEBUG

  private func runJS() {
    do {
      let result = try runtime.runJavaScript(fromFile: "main.js")
      print("✅ JS returned:", result)
    } catch {
      print("❌ JS threw an error:", error)
    }
  }
  #endif
}
