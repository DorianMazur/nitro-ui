//
// Created by Marc Rousavy on 21.02.24.
//

#pragma once

// Forward declare a few of the common types that might have cyclic includes.
namespace margelo::nitro {
class JSICache;

template <typename T, typename Enable>
struct JSIConverter;
} // namespace margelo::nitro

#include <NitroModulesCxx/Dispatcher.hpp>
#include <NitroModulesCxx/JSCallback.hpp>
#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/PromiseType.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>
#include <NitroModulesCxx/LazyJSON.hpp>
#include <jsi/jsi.h>

namespace margelo::nitro {

using namespace facebook;

// LazyJSON => LazyJSON
template <>
struct JSIConverter<LazyJSON> final {
  static inline LazyJSON fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
    throw std::runtime_error("TODO: Implement!");
  }

  static inline jsi::Value toJSI(jsi::Runtime& runtime, const LazyJSON& json) {
    throw std::runtime_error("TODO: Implement!");
  }

  static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    return value.isObject();
  }
};

} // namespace margelo::nitro
