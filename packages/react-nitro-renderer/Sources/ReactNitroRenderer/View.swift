//
//  View.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

import UIKit
import NitroModulesAppleSwift
import yoga

public protocol View: AnyObject {
  associatedtype ViewType: UIView
  var view: ViewType { get }
  var yogaNode: YGNode { get }
  var yogaNodePtr: Double { get }
}

public extension View {
  var yogaNodePtr: Double {
    let address = UInt(bitPattern: yogaNode.ref)
    let bits = UInt64(address)
    return Double(bitPattern: bits)
  }
  
  var backgroundColor: Double? {
    guard let color = view.backgroundColor else {
      return 0
    }
    let resolved = color.resolvedColor(with: view.traitCollection)
    guard let rgba = resolved.rgba else {
      return 0
    }
    return Double(rgba)
  }

  func setBackgroundColor(color: Double) throws {
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    view.backgroundColor = UIColor(rgba: rgba)
  }
  
  var safeAreaInsets: EdgeInsets {
    let insets = view.safeAreaInsets
    return EdgeInsets(top: insets.top, right: insets.right, bottom: insets.bottom, left: insets.left)
  }
  var borderRadius: Double {
    get { view.layer.cornerRadius }
    set { view.layer.cornerRadius = newValue }
  }
  var borderWidth: Double {
    get { view.layer.borderWidth }
    set { view.layer.borderWidth = newValue }
  }
  var borderColor: Double {
    get {
      guard let color = view.layer.borderColor else { return 0 }
      let uiColor = UIColor(cgColor: color)
      let rgba = uiColor.rgba ?? 0
      return Double(rgba)
    }
    set {
      let rgba = UInt32(newValue)
      let color = UIColor(rgba: rgba)
      view.layer.borderColor = color.cgColor
    }
  }
  var opacity: Double {
    get { view.alpha }
    set { view.alpha = newValue }
  }
  var clipsToBounds: Bool {
    get { view.clipsToBounds }
    set { view.clipsToBounds = newValue }
  }
  var userInteractionEnabled: Bool {
    get { view.isUserInteractionEnabled }
    set { view.isUserInteractionEnabled = newValue }
  }
  var accessibilityLabel: String? {
    get { view.accessibilityLabel }
    set {
      view.accessibilityLabel = newValue
      view.isAccessibilityElement = newValue != nil
    }
  }

  var frame: Frame {
    get {
      return Frame(x: view.frame.minX,
                   y: view.frame.minY,
                   width: view.frame.width,
                   height: view.frame.height)
    }
    set {
      let nextFrame = CGRect(x: newValue.x,
                          y: newValue.y,
                          width: newValue.width,
                          height: newValue.height)
      if view.frame != nextFrame { view.frame = nextFrame }
    }
  }

  func appendChild(child: any HybridViewSpec) throws {
    guard let child = child as? any View else {
      throw RuntimeError.error(withMessage: "Expected child to be a HybridView")
    }

    
    view.addSubview(child.view)
  }
  
  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {
    guard let child = child as? any View else {
      throw RuntimeError.error(withMessage: "Expected child to be a HybridView")
    }
    guard let beforeChild = beforeChild as? any View else {
      throw RuntimeError.error(withMessage: "Expected beforeChild to be a HybridView")
    }
    
    view.insertSubview(child.view, belowSubview: beforeChild.view)
  }
  
  func removeChild(child: any HybridViewSpec) throws {
    guard let child = child as? any View else {
      throw RuntimeError.error(withMessage: "Expected child to be a HybridView")
    }
    
    child.view.removeFromSuperview()
  }
}
