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
  private static var scenes: [UIWindowScene: (Result<UIWindow, Error>) -> Void] = [:]

  public static func reset() {
    onSceneCreated = nil
  }
  
  internal static func registerRoot(onSceneCreated: @escaping (any HybridWindowSceneSpec) -> any HybridWindowSpec) throws {
    guard Self.onSceneCreated == nil else {
      throw RuntimeError("Tried to call registerRoot(..) twice!")
    }
    Self.onSceneCreated = onSceneCreated
    // Call JS after registerRoot returns, using only the scenes already connected.
    DispatchQueue.main.async { [scenes] in
      for scene in scenes.keys {
        Self.scenes[scene]?(Result { try Self.onSceneCreated(scene) })
      }
    }
  }

  public static func registerScene(_ scene: UIWindowScene, onReady: @escaping (Result<UIWindow, Error>) -> Void) {
    scenes[scene] = onReady
    if Self.onSceneCreated != nil {
      onReady(Result { try Self.onSceneCreated(scene) })
    }
  }

  public static func unregisterScene(_ scene: UIWindowScene) {
    scenes.removeValue(forKey: scene)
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
