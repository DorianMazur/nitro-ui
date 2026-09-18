import type { HybridObject, Sync } from 'nitro-modules'
import { WindowScene } from './WindowScene.nitro'
import { Window } from './Window.nitro'
import { ViewController } from './ViewController.nitro'
import { View } from './View.nitro'
import { Label } from './Label.nitro'

// Packing those factory methods behind `Application` can make our
// lifes easier for Android in the future (because of `Context`)
export interface Application extends HybridObject<{ ios: 'swift' }> {
  createView(): View
  createLabel(): Label
  createViewController(): ViewController
  createWindow(scene: WindowScene, viewController: ViewController): Window
  registerRoot(onSceneCreated: Sync<(scene: WindowScene) => Window>): void
}
