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
#include <utility>
#include <mutex>

#if DEBUG
extern "C" void react_nitro_reload();
#endif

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
  static std::once_flag registered;
  std::call_once(registered, [] {
    margelo::nitro::core::registerHybridObjectConstructors();
    margelo::nitro::renderer::registerHybridObjectConstructors();
    margelo::nitro::nitrofetch::registerHybridObjectConstructors();
  });
#if DEBUG
  auto name = jsi::PropNameID::forAscii(*_runtime, "__reload");
  _runtime->global().setProperty(*_runtime, name, jsi::Function::createFromHostFunction(
    *_runtime, name, 0, [](jsi::Runtime&, const jsi::Value&, const jsi::Value*, size_t) {
      react_nitro_reload();
      return jsi::Value::undefined();
    }));
#endif
}

PreparedJavaScript JSRuntime::prepareJavaScriptFromFile(const std::string& filePath) {
  auto buffer = loadFile(filePath);
  auto prepared = _runtime->prepareJavaScript(buffer, filePath);
  return PreparedJavaScript(prepared);
}

RuntimeResult JSRuntime::runPreparedJavaScript(PreparedJavaScript preparedJS) {
  try {
    jsi::Value result = _runtime->evaluatePreparedJavaScript(preparedJS.preparedJS);
    _runtime->drainMicrotasks();
    auto stringifiedResult = result.toString(*_runtime).utf8(*_runtime);
    return RuntimeResult::successful(stringifiedResult);
  } catch (const std::exception& exception) {
    return RuntimeResult::error(exception.what());
  }
}

RuntimeResult JSRuntime::runJavaScriptFromFile(const std::string& filePath) {
  try {
    auto buffer = loadFile(filePath);
    auto result = _runtime->evaluateJavaScript(buffer, filePath);
    _runtime->drainMicrotasks();
    auto stringifiedResult = result.toString(*_runtime).utf8(*_runtime);
    return RuntimeResult::successful(stringifiedResult);
  } catch (const std::exception& exception) {
    return RuntimeResult::error(exception.what());
  }
}

std::shared_ptr<jsi::Buffer> JSRuntime::loadFile(const std::string& filePath) {
  swift::String fullFilePath = React_Nitro_Example::BundleHelper::resolveBundleFilePath(filePath);
  return std::make_shared<MappedFileBuffer>(static_cast<std::string>(fullFilePath));
}

RuntimeResult::RuntimeResult(std::variant<ValueResult, ErrorResult> result)
  : _result(std::move(result)) {}

RuntimeResult RuntimeResult::successful(std::string result) {
  return RuntimeResult(ValueResult(result));
}
RuntimeResult RuntimeResult::error(std::string error) {
  return RuntimeResult(ErrorResult(error));
}

bool RuntimeResult::hasResult() const noexcept {
  return std::holds_alternative<ValueResult>(_result);
}
bool RuntimeResult::hasError() const noexcept {
  return std::holds_alternative<ErrorResult>(_result);
}
  
std::string RuntimeResult::getResultStringified() const {
  auto result = std::get<ValueResult>(_result);
  return result.result;
}
  
std::string RuntimeResult::getErrorStringified() const {
  auto result = std::get<ErrorResult>(_result);
  return result.error;
}

} // namespace margelo::nitro
