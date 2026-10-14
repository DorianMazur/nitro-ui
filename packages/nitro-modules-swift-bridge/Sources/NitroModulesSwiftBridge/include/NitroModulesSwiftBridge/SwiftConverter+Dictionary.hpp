#pragma once

#include <NitroModulesSwiftBridge/SwiftConverter.hpp>
#include <NitroModulesSwiftBridge/SwiftOptionalSlot.hpp>

namespace margelo::nitro {

// Swift Dictionary's Hashable constraint is not exported to C++. Nitrogen
// supplies a concrete facade, while element conversion stays in this template.
// SwiftValueSlot is std::optional<SwiftValue> for imported C++ values, see SwiftOptionalSlot.
template <typename Map, typename Dictionary, typename SwiftKey, typename SwiftValue, typename SwiftValueSlot = swift::Optional<SwiftValue>>
struct SwiftDictionaryConverter {
  using SwiftType = Dictionary;
  using KeyConverter = SwiftConverter<typename Map::key_type, SwiftKey>;
  using ValueConverter = SwiftConverter<typename Map::mapped_type, SwiftValue>;
  using ValueSlot = SwiftOptionalSlot<SwiftValueSlot>;

  static Map fromSwift(const SwiftType& value) {
    Map result;
    auto cursor = value.makeCursor();
    auto key = swift::Optional<typename KeyConverter::SwiftType>::none();
    auto element = ValueSlot::none();
    while (cursor.next(key, element)) {
      result.emplace(KeyConverter::fromSwift(key.get()), ValueConverter::fromSwift(ValueSlot::get(element)));
    }
    return result;
  }

  static SwiftType toSwift(const Map& value) {
    auto result = SwiftType::init(static_cast<swift::Int>(value.size()));
    for (const auto& [key, element] : value) {
      result.set(KeyConverter::toSwift(key), ValueConverter::toSwift(element));
    }
    return result;
  }
};

} // namespace margelo::nitro
