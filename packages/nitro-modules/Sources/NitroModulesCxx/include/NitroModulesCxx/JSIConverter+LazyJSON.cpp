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
  jsi::ISerialization* serializer = jsi::castInterface<jsi::ISerialization>(&runtime);
  return serializer->serialize(arg);
}

jsi::Value JSIConverter<LazyJSON>::toJSI(jsi::Runtime& runtime, const LazyJSON& json) {
  jsi::ISerialization* serializer = jsi::castInterface<jsi::ISerialization>(&runtime);
  return serializer->deserialize(json);
}

} // namespace margelo::nitro
