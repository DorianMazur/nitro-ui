//
//  ModifierKey+toUIKeyModifierFlags.swift
//  ReactNitroRenderer
//
//  Created by Marc Rousavy on 18.09.26.
//

#if os(macOS)
import AppKit

extension ModifierKey {
  func toModifierFlags() -> NSEvent.ModifierFlags {
    switch self {
    case .command:
      return .command
    case .alternate:
      return .option
    case .control:
      return .control
    case .shift:
      return .shift
    }
  }
}

extension [ModifierKey] {
  func toModifierFlags() -> NSEvent.ModifierFlags {
    return reduce(into: NSEvent.ModifierFlags()) { flags, modifier in
      flags.formUnion(modifier.toModifierFlags())
    }
  }
}
#else
import UIKit

extension ModifierKey {
  func toUIKeyModifierFlags() -> UIKeyModifierFlags {
    switch self {
    case .command:
      return .command
    case .alternate:
      return .alternate
    case .control:
      return .control
    case .shift:
      return .shift
    }
  }
}

extension [ModifierKey] {
  func toUIKeyModifierFlags() -> UIKeyModifierFlags {
    return reduce(into: UIKeyModifierFlags()) { flags, modifier in
      flags.formUnion(modifier.toUIKeyModifierFlags())
    }
  }
}
#endif
