//
//  SwiftConverter+Optional.hpp
//  NitroModules
//

#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <optional>

namespace margelo::nitro {

// std::optional<T> <> swift::Optional<SwiftConverter<T>::SwiftType>
template <typename TInner, typename SwiftElement>
struct SwiftOptionalConverter {
  using SwiftType = swift::Optional<SwiftElement>;

  static inline std::optional<TInner> fromSwift(const SwiftType& value) {
    if (value.isNone()) {
      return std::nullopt;
    }
    return std::make_optional(SwiftConverter<TInner, SwiftElement>::fromSwift(value.get()));
  }

  static inline SwiftType toSwift(const std::optional<TInner>& value) {
    if (!value.has_value()) {
      return SwiftType::none();
    }
    return SwiftType::init(SwiftConverter<TInner, SwiftElement>::toSwift(*value));
  }
};

template <SwiftConvertible TInner>
struct SwiftConverter<std::optional<TInner>> final : SwiftOptionalConverter<TInner, typename SwiftConverter<TInner>::SwiftType> {};

template <typename TInner, typename SwiftElement>
struct SwiftConverter<std::optional<TInner>, swift::Optional<SwiftElement>> final : SwiftOptionalConverter<TInner, SwiftElement> {};

} // namespace margelo::nitro
