//
//  SwiftConverter+Array.hpp
//  NitroModules
//

#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <vector>

namespace margelo::nitro {

// std::vector<T> <> swift::Array<SwiftConverter<T>::SwiftType>
template <typename ElementType, typename SwiftElement>
struct SwiftArrayConverter {
  using SwiftType = swift::Array<SwiftElement>;

  static inline std::vector<ElementType> fromSwift(const SwiftType& value) {
    auto length = value.getCount();
    std::vector<ElementType> result;
    result.reserve(static_cast<size_t>(length));
    for (swift::Int i = 0; i < length; ++i) {
      result.emplace_back(SwiftConverter<ElementType, SwiftElement>::fromSwift(value[i]));
    }
    return result;
  }

  static inline SwiftType toSwift(const std::vector<ElementType>& value) {
    auto result = SwiftType::init();
    result.reserveCapacity(static_cast<swift::Int>(value.size()));
    for (const auto& element : value) {
      result.append(SwiftConverter<ElementType, SwiftElement>::toSwift(element));
    }
    return result;
  }
};

template <SwiftConvertible ElementType>
struct SwiftConverter<std::vector<ElementType>> final : SwiftArrayConverter<ElementType, typename SwiftConverter<ElementType>::SwiftType> {
};

template <typename ElementType, typename SwiftElement>
struct SwiftConverter<std::vector<ElementType>, swift::Array<SwiftElement>> final : SwiftArrayConverter<ElementType, SwiftElement> {};

} // namespace margelo::nitro
