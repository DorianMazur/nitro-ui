//
//  JSRuntime.cpp
//  React Nitro Example
//
//  Created by Marc Rousavy on 17.09.26.
//

#include "JSRuntime.hpp"
#include "MappedFileBuffer.hpp"
#include <hermes/hermes.h>
#include <NitroModulesCxx/InstallNitro.hpp>
#include <NitroModulesAppleCxx/UIThreadDispatcher.hpp>

// This needs to be automated/code-generated
#include <ReactNitroCoreAppleCxx/ReactNitroCoreAutolinking.hpp>
#include <ReactNitroRendererAppleCxx/ReactNitroRendererAutolinking.hpp>
#include <NitroFetchAppleCxx/NitroFetchAutolinking.hpp>

#include "React_Nitro_Example-Swift.h"

namespace margelo::nitro {

using namespace facebook;

namespace {
class MicrotaskDispatcher final : public UIThreadDispatcher {
public:
  explicit MicrotaskDispatcher(const std::shared_ptr<jsi::Runtime>& runtime) : _runtime(runtime) {}

  void runAsync(std::function<void()>&& task) override {
    UIThreadDispatcher::runAsync([runtime = _runtime, task = std::move(task)] {
      if (auto js = runtime.lock()) {
        task();
        js->drainMicrotasks();
      }
    });
  }

private:
  std::weak_ptr<jsi::Runtime> _runtime;
};
}

JSRuntime::JSRuntime() {
  // 1. Create Hermes Runtime
  auto config = ::hermes::vm::RuntimeConfig::Builder()
    .withES6BlockScoping(true)
    .withES6Proxy(true)
    .withEnableGenerator(true)
    .withEnableAsyncGenerators(true)
    .withIntl(true)
    .withMicrotaskQueue(true)
    .build();
  _runtime = facebook::hermes::makeHermesRuntime(config);
  // 2. Install Nitro
  auto dispatcher = std::make_shared<MicrotaskDispatcher>(_runtime);
  margelo::nitro::install(*_runtime, dispatcher);
  // 3. Install all autolinked Hybrid Objects (TODO: Refactor to Prototype system)
  margelo::nitro::core::registerHybridObjectConstructors();
  margelo::nitro::renderer::registerHybridObjectConstructors();
  margelo::nitro::nitrofetch::registerHybridObjectConstructors();
  _runtime->global().setProperty(
    *_runtime, "setExampleText",
    jsi::Function::createFromHostFunction(
      *_runtime, jsi::PropNameID::forAscii(*_runtime, "setExampleText"), 1,
      [](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value* args, size_t) -> jsi::Value {
        React_Nitro_Example::ExampleTextBridge::setText(args[0].asString(runtime).utf8(runtime));
        return jsi::Value::undefined();
      }));
}

PreparedJavaScript JSRuntime::prepareJavaScriptFromFile(const std::string& filePath) {
  auto buffer = loadFile(filePath);
  auto prepared = _runtime->prepareJavaScript(buffer, filePath);
  return PreparedJavaScript(prepared);
}

std::string JSRuntime::runPreparedJavaScript(PreparedJavaScript preparedJS) {
  jsi::Value result = _runtime->evaluatePreparedJavaScript(preparedJS.preparedJS);
  _runtime->drainMicrotasks();
  jsi::String stringifiedResult = result.toString(*_runtime);
  return stringifiedResult.utf8(*_runtime);
}

std::string JSRuntime::runJavaScriptFromFile(const std::string& filePath) {
  auto buffer = loadFile(filePath);
  jsi::Value result = _runtime->evaluateJavaScript(buffer, filePath);
  jsi::String stringifiedResult = result.toString(*_runtime);
  return stringifiedResult.utf8(*_runtime);
}

std::shared_ptr<jsi::Buffer> JSRuntime::loadFile(const std::string& filePath) {
  swift::String fullFilePath = React_Nitro_Example::BundleHelper::resolveBundleFilePath(filePath);
  return std::make_shared<MappedFileBuffer>(static_cast<std::string>(fullFilePath));
}


} // namespace margelo::nitro
