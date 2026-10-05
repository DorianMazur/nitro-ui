#pragma once

#include <NitroModulesAppleCxx/SwiftDictionaryConsumer.hpp>
#include <NitroModulesCxx/JSIConverter.hpp>
#include <NitroModulesCxx/JSIHelpers.hpp>
#include <concepts>
#include <exception>

namespace margelo::nitro {

// Dictionary's Hashable constraint is not exported to C++. Nitrogen supplies a
// concrete Swift facade that iterates in Swift and lends each entry for JSI conversion.
template <typename Dictionary, typename Key, typename Value>
  requires requires(Dictionary& dictionary, const Dictionary& constDictionary, swift::Int size, const Key& key, const Value& value,
                    const SwiftDictionaryConsumer& consumer) {
    { Dictionary::init(size) } -> std::same_as<Dictionary>;
    { dictionary.set(key, value) } -> std::same_as<void>;
    { constDictionary.forEach(consumer) } -> std::same_as<void>;
  }
struct SwiftDictionaryJSIConverter {
  static Dictionary fromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
    auto object = value.asObject(runtime);
    auto keys = object.getPropertyNames(runtime);
    const auto size = keys.size(runtime);
    auto dictionary = Dictionary::init(static_cast<swift::Int>(size));
    for (size_t i = 0; i < size; ++i) {
      auto key = keys.getValueAtIndex(runtime, i);
      auto entry = object.getProperty(runtime, key);
      dictionary.set(JSIConverter<Key>::fromJSI(runtime, key), JSIConverter<Value>::fromJSI(runtime, entry));
    }
    return dictionary;
  }

  static jsi::Value toJSI(jsi::Runtime& runtime, const Dictionary& dictionary) {
    jsi::Object object(runtime);
    struct Context {
      jsi::Runtime& runtime;
      jsi::Object& object;
      std::exception_ptr error;
    } context{runtime, object, nullptr};
    dictionary.forEach(SwiftDictionaryConsumer(&context, [](void* rawContext, const void* rawKey, const void* rawValue) noexcept {
      auto& context = *static_cast<Context*>(rawContext);
      try {
        auto swiftKey = NitroModulesAppleSwift::copySwiftValue<Key>(rawKey);
        auto swiftValue = NitroModulesAppleSwift::copySwiftValue<Value>(rawValue);
        auto key = JSIConverter<Key>::toJSI(context.runtime, swiftKey);
        auto value = JSIConverter<Value>::toJSI(context.runtime, swiftValue);
        context.object.setProperty(context.runtime, key, std::move(value));
        return true;
      } catch (...) {
        context.error = std::current_exception();
        return false;
      }
    }));
    if (context.error) {
      std::rethrow_exception(context.error);
    }
    return object;
  }

  static bool canConvert(jsi::Runtime& runtime, const jsi::Value& value) {
    if (!value.isObject()) {
      return false;
    }
    auto object = value.getObject(runtime);
    if (!isPlainObject(runtime, object)) {
      return false;
    }
    auto keys = object.getPropertyNames(runtime);
    if (keys.size(runtime) == 0) {
      return true;
    }
    auto key = keys.getValueAtIndex(runtime, 0);
    return JSIConverter<Key>::canConvert(runtime, key) && JSIConverter<Value>::canConvert(runtime, object.getProperty(runtime, key));
  }
};

} // namespace margelo::nitro
