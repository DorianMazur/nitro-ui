//
//  SwiftConverter+Array.hpp
//  NitroModules
//

#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <vector>

namespace margelo::nitro {

// std::vector<T> <> swift::Array<SwiftConverter<T>::SwiftType>
template <typename ElementType>
struct SwiftConverter<std::vector<ElementType>> final {
  using SwiftType = swift::Array<typename SwiftConverter<ElementType>::SwiftType>;

  static inline std::vector<ElementType> fromSwift(const SwiftType& value) {
    auto length = value.getCount();
    std::vector<ElementType> result;
    result.reserve(static_cast<size_t>(length));
    for (swift::Int i = 0; i < length; ++i) {
      result.emplace_back(SwiftConverter<ElementType>::fromSwift(value[i]));
    }
    return result;
  }

  static inline SwiftType toSwift(const std::vector<ElementType>& value) {
    auto result = SwiftType::init();
    result.reserveCapacity(static_cast<swift::Int>(value.size()));
    for (const auto& element : value) {
      result.append(SwiftConverter<ElementType>::toSwift(element));
    }
    return result;
  }
};

} // namespace margelo::nitro
