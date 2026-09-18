//
//  ArrayBuffer.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 14.07.24.
//

#pragma once

#include <NitroModulesCxx/BorrowingReference.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <jsi/jsi.h>
#include <thread>
#include <vector>

namespace margelo::nitro {

using namespace facebook;

class LazyJSON {
public:
  LazyJSON() = default;

private:
  // jsi::Serialized _serialized;
};

} // namespace margelo::nitro
