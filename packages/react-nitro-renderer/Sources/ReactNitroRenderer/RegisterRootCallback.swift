//
//  RegisterRootCallback.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

import NitroModulesAppleSwift
import UIKit

public struct RegisterRootCallback {
  // TODO: This is kinda ugly because we pull in that callback later in `SceneDelegate`, statically...
  private static var onSceneCreated: ((any HybridWindowSceneSpec) -> any HybridWindowSpec)? = nil
  private static var pendingScenes: [(UIWindowScene, (Result<UIWindow, Error>) -> Void)] = []

  public static func reset() {
    onSceneCreated = nil
    pendingScenes.removeAll()
  }
  
  internal static func registerRoot(onSceneCreated: @escaping (any HybridWindowSceneSpec) -> any HybridWindowSpec) throws {
    guard Self.onSceneCreated == nil else {
      throw RuntimeError("Tried to call registerRoot(..) twice!")
    }
    Self.onSceneCreated = onSceneCreated
    let pending = Self.pendingScenes
    Self.pendingScenes.removeAll()
    DispatchQueue.main.async {
      for (scene, completion) in pending {
        completion(Result { try Self.onSceneCreated(scene) })
      }
    }
  }

  public static func whenReady(_ scene: UIWindowScene, completion: @escaping (Result<UIWindow, Error>) -> Void) {
    if Self.onSceneCreated == nil {
      Self.pendingScenes.append((scene, completion))
    } else {
      completion(Result { try Self.onSceneCreated(scene) })
    }
  }
  
  public static func onSceneCreated(_ scene: UIWindowScene) throws -> UIWindow {
    guard let onSceneCreated = Self.onSceneCreated else {
      throw RuntimeError("No `onSceneCreated` listener was installed - was `registerRoot(..)` called?")
    }
    let hybridWindowScene = HybridWindowScene(scene: scene)
    let hybridWindow = onSceneCreated(hybridWindowScene)
    guard let window = hybridWindow as? any Window else {
      throw RuntimeError("Returned `HybridWindow` is not of type `Window`!")
    }
    return window.window
  }
}
