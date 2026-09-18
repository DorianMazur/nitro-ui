//
//  View.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

import UIKit
import NitroModulesAppleSwift

public protocol View: AnyObject {
  associatedtype ViewType: UIView
  var view: ViewType { get }
}

public extension View {
  var backgroundColor: Double {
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
  
  func addSubView(view: any HybridViewSpec) throws {
    guard let newView = view as? any View else {
      throw RuntimeError("Cannot add \(view) as subview - it is not of type `View`!")
    }
    self.view.addSubview(newView.view)
  }
}
