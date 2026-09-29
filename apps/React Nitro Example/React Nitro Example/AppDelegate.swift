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
  private var loadTask: Task<Void, Never>?
  private var loadGeneration = 0
  #endif
  
  func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    #if DEBUG
    showDevLauncher()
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
      self.showDevLauncher()
      #else
      self.runtime = JSRuntime()
      self.runJS()
      #endif
    }
  }

  #if DEBUG
  private func showDevLauncher() {
    DevLauncher.show { [weak self] url, useSavedBundle in
      self?.loadDevBundle(from: url, useSavedBundle: useSavedBundle)
    }
  }

  private func loadDevBundle(from serverURL: String, useSavedBundle: Bool) {
    loadTask?.cancel()
    loadGeneration += 1
    let generation = loadGeneration
    DevLauncher.hide()
    loadTask = Task { [weak self] in
      guard let self else { return }
      do {
        let load = try await DevBundleLoader.load(from: serverURL, useSavedBundle: useSavedBundle)
        guard Task.isCancelled == false, generation == self.loadGeneration else {
          DevBundleLoader.discard(load)
          return
        }
        guard let base = URL(string: serverURL) else { throw URLError(.badURL) }
        let next = JSRuntime()
        let client: URL
        let fromCache: Bool
        switch load {
        case .ready(let file, _, let saved):
          client = file
          fromCache = saved
        case .buildError(let file, _, _):
          client = file
          fromCache = false
        }
        DevLauncher.prepareSession(serverURL: serverURL, fromCache: fromCache)
        do {
          _ = try next.runJavaScript(fromFileURL: client, sourceURL: base.appendingPathComponent("client.js"))
        } catch {
          DevBundleLoader.discard(load)
          print("Could not start Debug client:", error)
          showDevLauncher()
          return
        }
        rootFactory = nil
        runtime = next
        switch load {
        case .ready(_, let app, _):
          do {
            _ = try next.runJavaScript(fromFileURL: app, sourceURL: base.appendingPathComponent("app.js"))
            DevLauncher.markAppLoaded()
          } catch {
            DevBundleLoader.discard(load)
            print("Could not run Debug app bundle:", error)
            return
          }
          do {
            try await DevBundleLoader.save(load, from: serverURL)
          } catch {
            print("Could not cache Debug bundle:", error)
          }
        case .buildError(_, let title, let message):
          DevBundleLoader.discard(load)
          print("\(title): \(message)")
        }
      } catch {
        guard Task.isCancelled == false, generation == self.loadGeneration else { return }
        print("Could not load Debug bundle:", error)
        showDevLauncher()
      }
    }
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
