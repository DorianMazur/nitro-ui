//
//  HybridRootView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 17.09.2026.
//

import Foundation
import UIKit

@MainActor
class HybridRootElement: @preconcurrency HybridRootElementSpec, NitroView {
  let view = UIView()

  func clear() throws {
    
  }
}
