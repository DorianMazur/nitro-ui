//
//  LazyJSON.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 14.07.24.
//

#pragma once

#include <memory>
#include <jsi/jsi.h>

// Keep the JSI_UNSTABLE API out of headers consumed by other targets.
namespace facebook::jsi {
class Serialized;
class ISerialization;
}

namespace margelo::nitro {

using namespace facebook;

using LazyJSON = std::shared_ptr<jsi::Serialized>;

class LazyJSONParser {
public:
  LazyJSONParser();
  
  LazyJSON parse(const std::string& jsonString) const;
  std::string stringify(const LazyJSON& json) const;
  
private:
  jsi::ISerialization* _serializer;
  std::unique_ptr<jsi::Runtime> _runtime;
};

} // namespace margelo::nitro
