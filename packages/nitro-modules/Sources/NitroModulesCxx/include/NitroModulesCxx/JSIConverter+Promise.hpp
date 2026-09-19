//
// Created by Marc Rousavy on 21.02.24.
//

#pragma once

// Forward declare a few of the common types that might have cyclic includes.
namespace margelo::nitro {

template <typename T, typename Enable>
struct JSIConverter;
} // namespace margelo::nitro

#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesCxx/JSCallback.hpp>
#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/Promise.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>
#include <exception>
#include <jsi/jsi.h>
#include <memory>
#include <utility>
#include <variant>

namespace margelo::nitro {

using namespace facebook;

// Promise<T, std::exception> <> Promise<T>
template <typename TResult>
struct JSIConverter<std::shared_ptr<Promise<TResult>>> final {
  static inline std::shared_ptr<Promise<TResult>> fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
    // Create new Promise and prepare onResolved / onRejected callbacks
    auto promise = Promise<TResult>::create();
    auto thenCallback = [&]() {
      if constexpr (std::is_void_v<TResult>) {
        // void: resolve()
        // std::monostate is used as a placeholder for the first argument
        auto callback = JSCallback<void(std::monostate)>::make([promise](std::monostate) { promise->resolve(); });
        return JSIConverter<decltype(callback)>::toJSI(runtime, std::move(callback));
      } else {
        // T: resolve(T)
        auto callback = JSCallback<void(TResult)>::make([promise](TResult result) { promise->resolve(std::move(result)); });
        return JSIConverter<decltype(callback)>::toJSI(runtime, std::move(callback));
      }
    }();
    auto rejecter = JSCallback<void(std::exception_ptr)>::make([promise](const std::exception_ptr& exception) { promise->reject(exception); });
    auto catchCallback = JSIConverter<decltype(rejecter)>::toJSI(runtime, std::move(rejecter));

    // Chain .then listeners on JS Promise (onResolved and onRejected)
    jsi::Object jsPromise = value.asObject(runtime);
    jsi::Function thenFn = jsPromise.getProperty(runtime, PropNameIDCache::get(runtime, "then")).asObject(runtime).getFunction(runtime);
    thenFn.callWithThis(runtime, jsPromise, thenCallback, catchCallback);

    return promise;
  }

  static inline jsi::Value toJSI(jsi::Runtime& runtime, const std::shared_ptr<Promise<TResult>>& promise) {
    if (promise->isPending()) {
      // Get Promise ctor from global
      jsi::HostFunctionType executor = [promise](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* arguments,
                                                 size_t) -> jsi::Value {
        // Add resolver listener
        if constexpr (std::is_void_v<TResult>) {
          // It's resolving to void.
          auto resolver = JSIConverter<JSCallback<void()>>::fromJSI(runtime, arguments[0]);
          promise->addOnResolvedListener([resolver = std::move(resolver)]() { resolver.callAsyncAndForget(); });
        } else {
          // It's a type.
          auto resolver = JSIConverter<JSCallback<void(const TResult&)>>::fromJSI(runtime, arguments[0]);
          promise->addOnResolvedListener([resolver = std::move(resolver)](const TResult& result) { resolver.callAsyncAndForget(result); });
        }
        // Add rejecter listener
        auto rejecter = JSIConverter<JSCallback<void(const std::exception_ptr&)>>::fromJSI(runtime, arguments[1]);
        promise->addOnRejectedListener([rejecter = std::move(rejecter)](const std::exception_ptr& error) { rejecter.callAsyncAndForget(error); });

        return jsi::Value::undefined();
      };
      return CommonGlobals::Promise::callConstructor(runtime, std::move(executor));
    } else if (promise->isResolved()) {
      // Promise is already resolved - just return immediately
      if constexpr (std::is_void_v<TResult>) {
        // It's resolving to void.
        return CommonGlobals::Promise::resolved(runtime);
      } else {
        // It's resolving to a type.
        jsi::Value result = JSIConverter<TResult>::toJSI(runtime, promise->getResult());
        return CommonGlobals::Promise::resolved(runtime, std::move(result));
      }
    } else if (promise->isRejected()) {
      // Promise is already rejected - just return immediately
      jsi::Value error = JSIConverter<std::exception_ptr>::toJSI(runtime, promise->getError());
      return CommonGlobals::Promise::rejected(runtime, std::move(error));
    } else {
      std::string typeName = TypeInfo::getFriendlyTypename<TResult>(true);
      throw std::runtime_error("Promise<" + typeName + "> has invalid state!");
    }
  }

  static inline bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    if (!value.isObject()) {
      return false;
    }
    jsi::Object object = value.getObject(runtime);
    return CommonGlobals::Promise::isInstanceOf(runtime, object);
  }
};

} // namespace margelo::nitro
