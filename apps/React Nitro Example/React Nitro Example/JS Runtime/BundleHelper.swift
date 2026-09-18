//
//  BundleHelper.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 17.09.26.
//

import HermesJSI
import Hermes
import Foundation

public final nonisolated class BundleHelper {
  public static func resolveBundleFilePath(nameInBundle: String) -> String {
    return Bundle.main.bundleURL.appendingPathComponent(nameInBundle).path
  }
}
