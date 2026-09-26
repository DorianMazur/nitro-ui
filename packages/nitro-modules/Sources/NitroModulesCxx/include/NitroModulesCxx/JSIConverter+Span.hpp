//
// Created by Marc Rousavy on 26.09.26.
//

#pragma once

// Forward declare a few of the common types that might have cyclic includes.
namespace margelo::nitro {
template <typename T, typename Enable>
struct JSIConverter;
} // namespace margelo::nitro

#include <NitroModulesCxx/JSIConverter.hpp>

#include <cstdint>
#include <jsi/jsi.h>
#include <span>
#include <stdexcept>

namespace margelo::nitro {

using namespace facebook;

/**
 * Borrowed ArrayBuffer (`BorrowedArrayBuffer` in TS) -> `std::span<uint8_t>`
 *
 * The span points directly into the JS `ArrayBuffer`'s memory, without any copies,
 * allocations or `JSICache` entries. It is only valid during the synchronous method call
 * it was passed to, because the JS argument keeps the `ArrayBuffer` alive only until the call returns.
 * To keep the data for longer (e.g. in a member, a Promise or on another Thread),
 * copy it into an owning buffer with `ArrayBuffer::copy(span)`.
 * For example, capturing the span in `Promise<T>::async([=] { ... })` reads freed memory,
 * which is why nitrogen rejects borrowed parameters on C++ methods that return a Promise.
 *
 * This is one-way (JS -> native) only, so there is no `toJSI`.
 */
template <>
struct JSIConverter<std::span<uint8_t>> final {
  static inline std::span<uint8_t> fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
#ifdef NITRO_DEBUG
    if (!arg.isObject()) [[unlikely]] {
      throw std::invalid_argument("Value \"" + arg.toString(runtime).utf8(runtime) +
                                  "\" is not an ArrayBuffer - "
                                  "in fact, it's not even an object!");
    }
#endif
    jsi::Object object = arg.asObject(runtime);
    // Always checked (also in release): Hermes does not type-check `data()`/`size()`,
    // and native code may write through the returned span.
    if (!object.isArrayBuffer(runtime)) [[unlikely]] {
      throw std::invalid_argument("Object \"" + arg.toString(runtime).utf8(runtime) +
                                  "\" is not an ArrayBuffer! "
                                  "Are you maybe passing a TypedArray (e.g. Uint8Array)? Try to pass its `.buffer` value.");
    }
    jsi::ArrayBuffer arrayBuffer = std::move(object).getArrayBuffer(runtime);
    return std::span<uint8_t>(arrayBuffer.data(runtime), arrayBuffer.size(runtime));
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
