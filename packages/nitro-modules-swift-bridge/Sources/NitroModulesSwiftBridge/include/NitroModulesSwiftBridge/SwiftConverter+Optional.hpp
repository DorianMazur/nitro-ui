//
//  SwiftConverter+Optional.hpp
//  NitroModules
//

#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <optional>

namespace margelo::nitro {

// std::optional<T> <> swift::Optional<SwiftConverter<T>::SwiftType>
template <typename TInner>
struct SwiftConverter<std::optional<TInner>> final {
  using SwiftType = swift::Optional<typename SwiftConverter<TInner>::SwiftType>;

  static inline std::optional<TInner> fromSwift(const SwiftType& value) {
    if (value.isNone()) {
      return std::nullopt;
    }
    return std::make_optional(SwiftConverter<TInner>::fromSwift(value.get()));
  }

  static inline SwiftType toSwift(const std::optional<TInner>& value) {
    if (!value.has_value()) {
      return SwiftType::none();
    }
    return SwiftType::init(SwiftConverter<TInner>::toSwift(*value));
  }
};

} // namespace margelo::nitro
