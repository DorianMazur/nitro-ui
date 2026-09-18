//
//  LazyJSON.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 14.07.24.
//

#include "LazyJSON.hpp"
#include <hermes/hermes.h>
#include <NitroModulesCxx/CommonGlobals.hpp>

namespace margelo::nitro {

using namespace facebook;

LazyJSONParser::LazyJSONParser() {
  auto config = ::hermes::vm::RuntimeConfig::Builder()
    .withES6BlockScoping(false)
    .withES6Proxy(false)
    .withEnableGenerator(false)
    .withEnableAsyncGenerators(false)
    .withIntl(false)
    .withMicrotaskQueue(false)
    .build();
  _runtime = facebook::hermes::makeHermesRuntime(config);
  _serializer = jsi::castInterface<jsi::ISerialization>(_runtime.get());
  if (_serializer == nullptr) {
    throw std::runtime_error("jsi::ISerialization is not enabled!");
  }
}

LazyJSON LazyJSONParser::parse(const std::string& jsonString) const {
  jsi::String jsJsonString = jsi::String::createFromUtf8(*_runtime, jsonString);
  jsi::Value json = CommonGlobals::JSON::parse(*_runtime, jsJsonString);
  std::shared_ptr<jsi::Serialized> serialized = _serializer->serialize(json);
  return LazyJSON(serialized);
}

std::string LazyJSONParser::stringify(const LazyJSON& json) const {
  jsi::Value jsJson = _serializer->deserialize(json);
  jsi::String jsJsonString = CommonGlobals::JSON::stringify(*_runtime, jsJson);
  return jsJsonString.utf8(*_runtime);
}

} // namespace margelo::nitro
