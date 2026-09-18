//
//  File.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 17.09.2026.
//

import Foundation
import UIKit
import NitroModulesAppleSwift

@MainActor
protocol NitroView: HybridObject {
  var view: UIView { get }
  var backgroundColor: String {get set}
  var width: Double  {get set}
  var height: Double {get set}
}
extension NitroView {
  var backgroundColor: String {
    get {
      // TODO: fix
      return "red"
    }
    set {
      view.backgroundColor = UIColor.red
    }
  }
  
  var width: Double {
    get {
      return view.frame.width
    }
    set {
      view.frame.size = CGSize(width: width, height: height)
    }
  }

  var height: Double {
    get {
      return view.frame.height
    }
    set {
      view.frame.size = CGSize(width: width, height: height)
    }
  }
  
  func appendChild(child: any HybridHostComponentSpec) throws {
    guard let child = child as? HybridView else {
      throw RuntimeError.error(withMessage: "Expected child to be a HybridView")
    }

    
    view.addSubview(child.view)
  }
  
  func insertBefore(child: any HybridHostComponentSpec, beforeChild: any HybridHostComponentSpec) throws {
    guard let child = child as? HybridView else {
      throw RuntimeError.error(withMessage: "Expected child to be a HybridView")
    }
    guard let beforeChild = beforeChild as? HybridView else {
      throw RuntimeError.error(withMessage: "Expected beforeChild to be a HybridView")
    }
    
    view.insertSubview(child.view, aboveSubview: beforeChild.view)
  }
  
  func removeChild(child: any HybridHostComponentSpec) throws {
    guard let child = child as? HybridView else {
      throw RuntimeError.error(withMessage: "Expected child to be a HybridView")
    }
    
    child.view.removeFromSuperview()
  }
}
