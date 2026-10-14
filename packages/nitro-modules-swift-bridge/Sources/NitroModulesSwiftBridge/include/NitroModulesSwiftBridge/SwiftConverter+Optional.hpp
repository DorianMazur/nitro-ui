//
//  SwiftConverter+Optional.hpp
//  NitroModules
//

#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <optional>

namespace margelo::nitro {

// std::optional<CppElementType> <> swift::Optional<SwiftElementType>
template <typename CppElementType, typename SwiftElementType>
struct SwiftConverter<std::optional<CppElementType>, swift::Optional<SwiftElementType>> {
  using SwiftType = swift::Optional<SwiftElementType>;

  static inline std::optional<CppElementType> fromSwift(const SwiftType& value) {
    if (value.isNone()) {
      return std::nullopt;
    }
    return std::make_optional(SwiftConverter<CppElementType, SwiftElementType>::fromSwift(value.get()));
  }

  static inline SwiftType toSwift(const std::optional<CppElementType>& value) {
    if (!value.has_value()) {
      return SwiftType::none();
    }
    return SwiftType::init(SwiftConverter<CppElementType, SwiftElementType>::toSwift(*value));
  }
};

// std::optional<CppElementType> <> std::optional<SwiftElementType>
// C++ cannot create a swift::Optional of an imported C++ type because Swift does not export its
// type metadata accessor, so those optionals cross the boundary as std::optional.
template <typename CppElementType, typename SwiftElementType>
struct SwiftConverter<std::optional<CppElementType>, std::optional<SwiftElementType>> {
  using SwiftType = std::optional<SwiftElementType>;

  static inline std::optional<CppElementType> fromSwift(const SwiftType& value) {
    if constexpr (std::is_same_v<CppElementType, SwiftElementType>) {
      return value;
    } else {
      if (!value.has_value()) {
        return std::nullopt;
      }
      return std::make_optional(SwiftConverter<CppElementType, SwiftElementType>::fromSwift(*value));
    }
  }

  static inline SwiftType toSwift(const std::optional<CppElementType>& value) {
    if constexpr (std::is_same_v<CppElementType, SwiftElementType>) {
      return value;
    } else {
      if (!value.has_value()) {
        return std::nullopt;
      }
      return std::make_optional(SwiftConverter<CppElementType, SwiftElementType>::toSwift(*value));
    }
  }
};

// Automatically select the Swift optional type from the element's default converter,
// e.g. std::optional<double> -> swift::Optional<double>.
template <SwiftConvertible CppElementType>
struct SwiftConverter<std::optional<CppElementType>> final
    : SwiftConverter<std::optional<CppElementType>, swift::Optional<typename SwiftConverter<CppElementType>::SwiftType>> {};

} // namespace margelo::nitro
