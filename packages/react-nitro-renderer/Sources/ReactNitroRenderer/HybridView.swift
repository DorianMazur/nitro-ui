//
//  HybridView.swift
//  ReactNitroRenderer
//
//  Created by Hanno Gödecke on 17.09.2026.
//

import Foundation
import NitroModulesAppleSwift
import UIKit

@MainActor
class HybridView: @preconcurrency HybridHostComponentSpec, NitroView {
  public let view = UIView()
  
}
