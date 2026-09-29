//
//  AppDelegate.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 16.09.26.
//

import ReactNitroRuntime
import ReactNitroRenderer
import Foundation
import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate, RuntimeReloadableAppDelegate, RootHostingAppDelegate {
  private var runtime = JSRuntime()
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
  #if DEBUG
  private let devServerURL = URL(string: "http://localhost:8081")!
  private var loadTask: Task<Void, Never>?
  private var loadGeneration = 0
  #endif
  
  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    #if DEBUG
    loadDebugBundle()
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
      self.loadDebugBundle()
      #else
      self.runtime = JSRuntime()
      self.runJS()
      #endif
    }
  }

  #if DEBUG
  private func loadDebugBundle() {
    loadTask?.cancel()
    loadGeneration += 1
    let generation = loadGeneration
    loadTask = Task { [weak self] in
      guard let self else { return }
      do {
        let client = try await download("client.js", timeout: 8)
        defer { try? FileManager.default.removeItem(at: client) }
        let app: URL?
        do {
          app = try await download("app.js", timeout: 60)
        } catch {
          print("Could not load Debug app bundle:", error)
          app = nil
        }
        defer { if let app { try? FileManager.default.removeItem(at: app) } }
        guard Task.isCancelled == false, generation == loadGeneration else { return }

        let next = JSRuntime()
        _ = try next.runJavaScript(fromFileURL: client, sourceURL: devServerURL.appendingPathComponent("client.js"))
        rootFactory = nil
        runtime = next
        if let app {
          _ = try next.runJavaScript(fromFileURL: app, sourceURL: devServerURL.appendingPathComponent("app.js"))
        }
      } catch {
        guard Task.isCancelled == false, generation == loadGeneration else { return }
        print("Could not start Debug JavaScript:", error)
      }
    }
  }

  private func download(_ name: String, timeout: TimeInterval) async throws -> URL {
    var request = URLRequest(url: devServerURL.appendingPathComponent(name))
    request.timeoutInterval = timeout
    let (temporary, response) = try await URLSession.shared.download(for: request)
    try Task.checkCancellation()
    guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
    let file = FileManager.default.temporaryDirectory
      .appendingPathComponent(UUID().uuidString).appendingPathExtension("js")
    try FileManager.default.moveItem(at: temporary, to: file)
    return file
  }
  #endif
  
  private func runJS() {
    do {
      let result = try runtime.runJavaScript(fromFile: "main.js")
      print("✅ JS returned:", result)
    } catch {
      print("❌ JS threw an error:", error)
    }
  }
}
