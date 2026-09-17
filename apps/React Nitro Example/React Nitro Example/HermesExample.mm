#import "HermesExample.h"
#include <hermes/hermes.h>
#include <NitroModulesCxx/InstallNitro.hpp>
#include <NitroModulesAppleCxx/UIThreadDispatcher.hpp>

// This needs to be automated/code-generated
#include <ReactNitroCoreAppleCxx/ReactNitroCoreAutolinking.hpp>
#include <ReactNitroRendererAppleCxx/ReactNitroRendererAutolinking.hpp>
#include <NitroFetchAppleCxx/NitroFetchAutolinking.hpp>

NSString *HermesExampleEvaluate(void) {
  NSString *path = [NSBundle.mainBundle.bundlePath stringByAppendingPathComponent:@"main.js"];
  NSString *source = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
  try {
    // 1. Create Hermes Runtime
    auto config = hermes::vm::RuntimeConfig::Builder()
        .withES6BlockScoping(true)
        .withES6Proxy(true)
        .withEnableGenerator(true)
        .withEnableAsyncGenerators(true)
        .withIntl(true)
        .withMicrotaskQueue(true)
        .build();
    auto runtime = facebook::hermes::makeHermesRuntime(config);
    // 2. Install Nitro
    auto dispatcher = std::make_shared<margelo::nitro::UIThreadDispatcher>();
    margelo::nitro::install(*runtime, dispatcher);
    // 3. Install all autolinked Hybrid Objects (TODO: Refactor to Prototype system)
    margelo::nitro::core::registerHybridObjectConstructors();
    margelo::nitro::renderer::registerHybridObjectConstructors();
    margelo::nitro::nitrofetch::registerHybridObjectConstructors();
    // 4. Run JS
    auto buffer = std::make_shared<facebook::jsi::StringBuffer>(source.UTF8String);
    runtime->evaluateJavaScript(buffer, "main.js");
    // Run queued Promise/async continuations before reading the result.
    runtime->drainMicrotasks();
    // 5. JS finished, display return value in UI (temporary)
    auto text = runtime->global().getProperty(*runtime, "NitroExample").asString(*runtime).utf8(*runtime);
    return [[NSString alloc] initWithBytes:text.data() length:text.size() encoding:NSUTF8StringEncoding];
  } catch (const std::exception& error) {
    return [NSString stringWithFormat:@"Hermes failed: %s", error.what()];
  }
}
