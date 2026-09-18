//
//  AppDelegate.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 16.09.26.
//

import UIKit
import ReactNitroRenderer
import ReactNitroRuntime

@main
class AppDelegate: UIResponder, UIApplicationDelegate {
  private var runtime: JSRuntime?
  
  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    // Override point for customization after application launch.
    loadJavaScript()
    return true
  }

  private func loadJavaScript() {
    RegisterRootCallback.reset()
    runtime = nil
    #if DEBUG
    let runtime = JSRuntime(onReload: {
      DispatchQueue.main.async {
        (UIApplication.shared.delegate as? AppDelegate)?.loadJavaScript()
      }
    })
    #else
    let runtime = JSRuntime()
    #endif
    self.runtime = runtime
    do {
      let result = try runtime.runJavaScript(fromFile: "main.js")
      print("✅ JS returned:", result)
    } catch {
      print("❌ JS threw an error:", error)
    }
  }

  // MARK: UISceneSession Lifecycle

  func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
    // Called when a new scene session is being created.
    // Use this method to select a configuration to create the new scene with.
    return UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
  }

  func application(_ application: UIApplication, didDiscardSceneSessions sceneSessions: Set<UISceneSession>) {
    // Called when the user discards a scene session.
    // If any sessions were discarded while the application was not running, this will be called shortly after application:didFinishLaunchingWithOptions.
    // Use this method to release any resources that were specific to the discarded scenes, as they will not return.
  }


}
