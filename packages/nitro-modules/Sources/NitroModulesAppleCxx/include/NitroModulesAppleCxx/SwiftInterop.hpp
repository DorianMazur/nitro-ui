#pragma once

#include <NitroModulesCxx/JSIConverter.hpp>
#include <cstdint>
#include <stdexcept>

namespace margelo::nitro {

// A byte of storage is necessary because Swift cannot export its zero-sized NullType.
struct SwiftNull {
  uint8_t storage = 0;
};

template <>
struct JSIConverter<SwiftNull> {
  static SwiftNull fromJSI(jsi::Runtime&, const jsi::Value& value) {
    if (!value.isNull()) {
      throw std::runtime_error("Expected null");
    }
    return {};
  }
  static jsi::Value toJSI(jsi::Runtime&, const SwiftNull&) { return jsi::Value::null(); }
  static bool canConvert(jsi::Runtime&, const jsi::Value& value) { return value.isNull(); }
};

template <uint64_t Tag>
struct UnsupportedSwiftType {
  uint8_t storage = 0;
};

template <uint64_t Tag>
struct JSIConverter<UnsupportedSwiftType<Tag>> {
  static UnsupportedSwiftType<Tag> fromJSI(jsi::Runtime&, const jsi::Value&) {
    throw std::runtime_error("This type is not yet supported by Swift interop");
  }
  static jsi::Value toJSI(jsi::Runtime&, UnsupportedSwiftType<Tag>) {
    throw std::runtime_error("This type is not yet supported by Swift interop");
  }
  static bool canConvert(jsi::Runtime&, const jsi::Value&) { return false; }
};

} // namespace margelo::nitro
