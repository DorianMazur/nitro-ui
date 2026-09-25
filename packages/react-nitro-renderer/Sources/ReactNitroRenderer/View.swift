//
//  View.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

#if os(macOS)
import AppKit
#else
import UIKit
#endif
import NitroModulesAppleSwift

public protocol View: AnyObject {
  associatedtype ViewType: PlatformView
  var view: ViewType { get }
}

public extension View {
  var backgroundColor: Double? {
    #if os(macOS)
    guard let color = view.layer?.backgroundColor,
          let rgba = NSColor(cgColor: color)?.rgba else {
      return 0
    }
    return Double(rgba)
    #else
    guard let color = view.backgroundColor else {
      return 0
    }
    let resolved = color.resolvedColor(with: view.traitCollection)
    guard let rgba = resolved.rgba else {
      return 0
    }
    return Double(rgba)
    #endif
  }

  func setBackgroundColor(color: Double) throws {
    guard let rgba = UInt32(exactly: color) else {
      throw RuntimeError("Invalid background color \(color): expected an integer between 0 and 0xffffffff in 0xRRGGBBAA format.")
    }
    #if os(macOS)
    view.wantsLayer = true
    view.layer?.backgroundColor = NSColor(rgba: rgba).cgColor
    #else
    view.backgroundColor = UIColor(rgba: rgba)
    #endif
  }
  
  var frame: Frame {
    get {
      return Frame(x: view.frame.minX,
                   y: view.frame.minY,
                   width: view.frame.width,
                   height: view.frame.height)
    }
    set {
      view.frame = CGRect(x: newValue.x,
                          y: newValue.y,
                          width: newValue.width,
                          height: newValue.height)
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
    guard let beforeChild = beforeChild as? HybridView else {
      throw RuntimeError.error(withMessage: "Expected beforeChild to be a HybridView")
    }
    
    #if os(macOS)
    view.addSubview(child.view, positioned: .above, relativeTo: beforeChild.view)
    #else
    view.insertSubview(child.view, aboveSubview: beforeChild.view)
    #endif
  }
  
  func removeChild(child: any HybridViewSpec) throws {
    guard let child = child as? any View else {
      throw RuntimeError.error(withMessage: "Expected child to be a HybridView")
    }
    
    child.view.removeFromSuperview()
  }
}
