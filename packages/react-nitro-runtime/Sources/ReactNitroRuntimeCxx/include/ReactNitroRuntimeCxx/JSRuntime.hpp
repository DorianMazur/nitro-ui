//
//  JSRuntime.hpp
//  ReactNitroRuntime
//
//  Created by Marc Rousavy on 17.09.26.
//

#pragma once

#include <NitroModulesAppleCxx/Result.hpp>
#include <jsi/jsi.h>
#include <memory>
#include <string>
#include <swift/bridging>

namespace margelo::nitro {

using namespace facebook;

/**
 Holds prepared JS
 */
struct PreparedJavaScript {
  std::shared_ptr<const jsi::PreparedJavaScript> preparedJS;
};

/**
 A JS Runtime exposed to Swift
 */
class JSRuntime {
public:
  explicit JSRuntime(void (*onReload)() = nullptr);

  Result<PreparedJavaScript> prepareJavaScriptFromFile(const std::string& filePath);
  Result<std::string> runPreparedJavaScript(PreparedJavaScript preparedJS);
  Result<std::string> runJavaScriptFromFile(const std::string& filePath);

  Result<void> reload();

private:
  static std::shared_ptr<jsi::Buffer> loadFile(const std::string& filePath);

private:
  std::unique_ptr<jsi::Runtime> _runtime;
} SWIFT_NONCOPYABLE;

} // namespace margelo::nitro
