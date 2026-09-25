//
//  RegisterRootCallback.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

public struct RegisterRootCallback {
  // TODO: This is kinda ugly because we pull in that callback later in `SceneDelegate`, statically...
  private static var onSceneCreated: ((any HybridWindowSceneSpec) -> any HybridWindowSpec)? = nil
  private static var pendingScenes: Set<PlatformWindowScene> = []
  private static var scenes: [PlatformWindowScene: (Result<PlatformWindow, Error>) -> Void] = [:]
  
  internal static func registerRoot(onSceneCreated: @escaping (any HybridWindowSceneSpec) -> any HybridWindowSpec) throws {
    guard Self.onSceneCreated == nil else {
      throw RuntimeError("Tried to call registerRoot(..) twice!")
    }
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

  public static func registerScene(_ scene: PlatformWindowScene, onReady: @escaping (Result<PlatformWindow, Error>) -> Void) {
    scenes[scene] = onReady
    if Self.onSceneCreated != nil {
      pendingScenes.remove(scene)
      onReady(Result { try Self.onSceneCreated(scene) })
    }
  }

  public static func unregisterScene(_ scene: PlatformWindowScene) {
    scenes.removeValue(forKey: scene)
    pendingScenes.remove(scene)
  }
  
  public static func onSceneCreated(_ scene: PlatformWindowScene) throws -> PlatformWindow {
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
