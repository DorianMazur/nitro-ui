//
// Created by Marc Rousavy on 21.02.24.
//

#include "JSIConverter+LazyJSON.hpp"

#include <NitroModulesCxx/Dispatcher.hpp>
#include <NitroModulesCxx/JSCallback.hpp>
#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/PromiseType.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>
#include <NitroModulesCxx/LazyJSON.hpp>
#include <jsi/jsi.h>

namespace margelo::nitro {

using namespace facebook;

LazyJSON JSIConverter<LazyJSON>::fromJSI(jsi::Runtime& runtime, const jsi::Value& arg) {
  // We receive a value from JS and capture it as fast as possible using serialization.
  jsi::ISerialization* serializer = jsi::castInterface<jsi::ISerialization>(&runtime);
  std::shared_ptr<jsi::Serialized> serialized = serializer->serialize(arg);
  throw std::runtime_error("TODO: Implement!");
}

jsi::Value JSIConverter<LazyJSON>::toJSI(jsi::Runtime& runtime, const LazyJSON& json) {
  throw std::runtime_error("TODO: Implement!");
}

} // namespace margelo::nitro
