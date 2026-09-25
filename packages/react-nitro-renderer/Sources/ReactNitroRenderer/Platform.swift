//
//  Platform.swift
//  ReactNitroRenderer
//

#if os(macOS)
import AppKit

public typealias PlatformView = NSView
public typealias PlatformViewController = NSViewController
public typealias PlatformWindow = NSWindow
public typealias PlatformScreen = NSScreen
public typealias PlatformColor = NSColor

/// AppKit has no scenes, so the app creates one of these for each window
/// it wants JS to fill.
public final class PlatformWindowScene: NSObject {
  var windows: [NSWindow] = []
}

/// An `NSView` with a top-left origin, so frames match UIKit.
final class FlippedView: NSView {
  override var isFlipped: Bool { true }
}
#else
import UIKit

public typealias PlatformView = UIView
public typealias PlatformViewController = UIViewController
public typealias PlatformWindow = UIWindow
public typealias PlatformScreen = UIScreen
public typealias PlatformColor = UIColor
public typealias PlatformWindowScene = UIWindowScene
#endif
