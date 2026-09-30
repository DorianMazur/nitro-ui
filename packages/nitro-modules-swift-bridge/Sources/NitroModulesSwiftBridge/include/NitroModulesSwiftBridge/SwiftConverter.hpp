//
//  SwiftConverter.hpp
//  NitroModules
//

#pragma once

// Use the consuming module's Swift definitions to avoid duplicate C++ type metadata.
#ifndef SWIFT_SWIFT_H
#error Include your generated -Swift.h header before SwiftConverter.hpp.
#endif

namespace margelo::nitro {

/**
 * Converts C++ type T to and from its SwiftType without a JavaScript runtime.
 * Types shared directly with Swift (primitives and imported C++ types) pass through unchanged.
 * Specialize SwiftConverter<T> to provide a different Swift representation.
 */
template <typename T, typename Enable = void>
struct SwiftConverter final {
  SwiftConverter() = delete;

  using SwiftType = T;

  static inline T fromSwift(const SwiftType& value) {
    return value;
  }

  static inline SwiftType toSwift(const T& value) {
    return value;
  }
};

} // namespace margelo::nitro

#include <NitroModulesSwiftBridge/SwiftConverter+Array.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter+Optional.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter+String.hpp>
