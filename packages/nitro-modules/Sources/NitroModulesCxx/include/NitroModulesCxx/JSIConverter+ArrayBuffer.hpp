//
// Created by Marc Rousavy on 21.02.24.
//

#pragma once

// Forward declare a few of the common types that might have cyclic includes.
namespace margelo::nitro {
class ArrayBuffer;
class JSICache;

template <typename T, typename Enable>
struct JSIConverter;
} // namespace margelo::nitro

#include <NitroModulesCxx/JSIConverter.hpp>

#include <NitroModulesCxx/ArrayBuffer.hpp>
#include <NitroModulesCxx/IsSharedPtrTo.hpp>
#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <jsi/jsi.h>
#include <memory>
#include <type_traits>

namespace margelo::nitro {

using namespace facebook;

struct MutableBufferNativeState final : public jsi::NativeState {
public:
  explicit MutableBufferNativeState(const std::shared_ptr<jsi::MutableBuffer>& buffer) : buffer(buffer) {}
  std::shared_ptr<jsi::MutableBuffer> buffer;
};

// MutableBuffer <> ArrayBuffer
template <typename T>
struct JSIConverter<T, std::enable_if_t<is_shared_ptr_to_v<T, jsi::MutableBuffer>>> final {
  static inline std::shared_ptr<ArrayBuffer> fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
#ifdef NITRO_DEBUG
    if (!arg.isObject()) [[unlikely]] {
      throw std::invalid_argument("Value \"" + arg.toString(runtime).utf8(runtime) +
                                  "\" is not an ArrayBuffer - "
                                  "in fact, it's not even an object!");
    }
#endif

    jsi::Object object = arg.asObject(runtime);
#ifdef NITRO_DEBUG
    if (!object.isArrayBuffer(runtime)) [[unlikely]] {
      throw std::invalid_argument("Object \"" + arg.toString(runtime).utf8(runtime) +
                                  "\" is not an ArrayBuffer! "
                                  "Are you maybe passing a TypedArray (e.g. Uint8Array)? Try to pass its `.buffer` value.");
    }
#endif
    if (object.hasNativeState(runtime)) {
      // It might already be a NativeBuffer! Let's try to get the jsi::MutableBuffer from the jsi::NativeState...
      auto mutableBufferHolder = std::dynamic_pointer_cast<MutableBufferNativeState>(object.getNativeState(runtime));
      if (mutableBufferHolder != nullptr) [[likely]] {
        if (auto arrayBuffer = std::dynamic_pointer_cast<ArrayBuffer>(mutableBufferHolder->buffer)) [[likely]] {
          return arrayBuffer;
        }
      }
    }

    return std::make_shared<JSArrayBuffer>(runtime, std::move(object).getArrayBuffer(runtime));
  }
  static inline jsi::Value toJSI(jsi::Runtime& runtime, const std::shared_ptr<jsi::MutableBuffer>& buffer) {
    if (auto jsBuffer = std::dynamic_pointer_cast<JSArrayBuffer>(buffer)) {
      // It already is a JSBuffer! Let's try to just get its existing jsi::Value...
      const jsi::ArrayBuffer* jsValue = jsBuffer->getJSArrayBuffer(runtime);
      if (jsValue != nullptr) [[likely]] {
        return jsi::Value(runtime, *jsValue);
      }
    }

    // 1. Create jsi::ArrayBuffer
    jsi::ArrayBuffer arrayBuffer(runtime, buffer);
    // 2. Wrap jsi::MutableBuffer in jsi::NativeState holder & attach it
    auto mutableBufferHolder = std::make_shared<MutableBufferNativeState>(buffer);
    arrayBuffer.setNativeState(runtime, mutableBufferHolder);
    // 3. Notify the JS VM about memory retained outside of its heap
    if (auto nitroBuffer = std::dynamic_pointer_cast<ArrayBuffer>(buffer)) {
      size_t externalMemorySize = nitroBuffer->getExternalMemorySize();
      if (externalMemorySize > 0) {
        arrayBuffer.setExternalMemoryPressure(runtime, externalMemorySize);
      }
    }
    // 4. Return jsi::ArrayBuffer (with jsi::NativeState) to JS
    return arrayBuffer;
  }
  static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    if (value.isObject()) {
      jsi::Object object = value.getObject(runtime);
      return object.isArrayBuffer(runtime);
    }
    return false;
  }
};

} // namespace margelo::nitro
