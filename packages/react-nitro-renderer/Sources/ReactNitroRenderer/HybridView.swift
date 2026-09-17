//
//  HybridView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 17.09.2026.
//

import Foundation
import NitroModulesAppleSwift
import UIKit

class HybridView: HybridHostComponentSpec {
  public let view: UIView
  
  override init() {
    view = UIView()
  }
  
  func appendChild(child: any HybridHostComponentSpec) throws {
    guard let child = child as? HybridView else {
      throw RuntimeError("Expected child to be a HybridView")
    }

    
    view.addSubview(child.view)
  }
  
  func insertBefore(child: any HybridHostComponentSpec, beforeChild: any HybridHostComponentSpec) throws {
    guard let child = child as? HybridView else {
      throw RuntimeError("Expected child to be a HybridView")
    }
    guard let beforeChild = beforeChild as? HybridView else {
      throw RuntimeError("Expected beforeChild to be a HybridView")
    }
    
    view.insertSubview(child.view, aboveSubview: beforeChild.view)
  }
  
  func removeChild(child: any HybridHostComponentSpec) throws {
    guard let child = child as? HybridView else {
      throw RuntimeError("Expected child to be a HybridView")
    }
    
    child.view.removeFromSuperview()
  }
  
  
}
