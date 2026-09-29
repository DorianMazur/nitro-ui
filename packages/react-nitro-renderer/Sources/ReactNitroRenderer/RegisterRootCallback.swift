//
//  RegisterRootCallback.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

import NitroModulesAppleSwift
import UIKit

// TODO: Do we want to put this into something like AppDelegate or SceneDelegate instead? Like "ReactHost" or whatever?
public struct RegisterRootCallback {
  // TODO: This is kinda ugly because we pull in that callback later in `SceneDelegate`, statically...
  private static var onSceneCreated: (any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>)? = nil
  private static var pendingScenes: Set<UIWindowScene> = []
  private static var scenes: [UIWindowScene: (Result<UIWindow, Error>) -> Void] = [:]
  
  internal static func registerRoot(onSceneCreated: any Callback<any HybridWindowSceneSpec, any HybridWindowSpec>) throws {
    Self.onSceneCreated = onSceneCreated
    pendingScenes = Set(scenes.keys)
    // Call JS after registerRoot returns.
    DispatchQueue.main.async {
      let scenes = pendingScenes
      pendingScenes.removeAll()
      for scene in scenes {
        Self.scenes[scene]?(Result { try Self.onSceneCreated(scene) })
      }
    }
  }

  internal static func prepareForReload() {
    onSceneCreated = nil
    pendingScenes.removeAll()
  }

  public static func registerScene(_ scene: UIWindowScene, onReady: @escaping (Result<UIWindow, Error>) -> Void) {
    scenes[scene] = onReady
    if Self.onSceneCreated != nil {
      pendingScenes.remove(scene)
      onReady(Result { try Self.onSceneCreated(scene) })
    }
  }

  public static func unregisterScene(_ scene: UIWindowScene) {
    scenes.removeValue(forKey: scene)
    pendingScenes.remove(scene)
  }
  
  public static func onSceneCreated(_ scene: UIWindowScene) throws -> UIWindow {
    guard let onSceneCreated = Self.onSceneCreated else {
      throw RuntimeError("No `onSceneCreated` listener was installed - was `registerRoot(..)` called?")
    }
    let hybridWindowScene = HybridWindowScene(scene: scene)
    let hybridWindow = onSceneCreated.callSync(hybridWindowScene)
    guard let window = hybridWindow as? any Window else {
      throw RuntimeError("Returned `HybridWindow` is not of type `Window`!")
    }
    return window.window
  }
}
