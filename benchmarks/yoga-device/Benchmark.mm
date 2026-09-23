#import "Benchmark.h"
#import <UIKit/UIKit.h>

#include <hermes/hermes.h>
#include <jsi/instrumentation.h>
#include <jsi/jsi.h>
#include <mach/mach_time.h>
#include <react/featureflags/ReactNativeFeatureFlags.h>
#include <react/featureflags/ReactNativeFeatureFlagsOverridesOSSStable.h>
#include <react/renderer/componentregistry/ComponentDescriptorProviderRegistry.h>
#include <react/renderer/components/view/ViewComponentDescriptor.h>
#include <react/renderer/uimanager/UIManagerBinding.h>
#include <react/renderer/uimanager/primitives.h>
#include <yoga/Yoga.h>
#include <yoga/event/event.h>
#include <bit>
#include <memory>
#include <string>

extern "C" struct SHUnit *sh_export_yoga(void);

using namespace facebook;
using namespace facebook::react;

namespace {
double ticksToMilliseconds;
double yogaStart;
double yogaElapsed;
int yogaLayouts;
int yogaMeasures;
int yogaCachedLayouts;

double now() {
  const uint64_t ticks = mach_continuous_time();
  return ticks * ticksToMilliseconds;
}

YGNodeRef rawNode(const jsi::Value &value) {
  const double number = value.getNumber();
  // Static Hermes represents opaque pointers by preserving their double bits.
  const uintptr_t address = std::bit_cast<uintptr_t>(number);
  return reinterpret_cast<YGNodeRef>(address);
}

std::shared_ptr<const ShadowNode> shadowNode(jsi::Runtime &runtime, const jsi::Value &value) {
  return Bridging<std::shared_ptr<const ShadowNode>>::fromJs(runtime, value);
}

void addFunction(jsi::Runtime &runtime, jsi::Object &object, const char *name,
                 unsigned int arity, jsi::HostFunctionType callback) {
  auto identifier = jsi::PropNameID::forAscii(runtime, name);
  auto function = jsi::Function::createFromHostFunction(runtime, identifier, arity, std::move(callback));
  object.setProperty(runtime, name, std::move(function));
}

void installControl(jsi::Runtime &runtime) {
  jsi::Object control(runtime);
  addFunction(runtime, control, "newNode", 0,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *, size_t) {
        const YGNodeRef node = YGNodeNew();
        const uintptr_t address = reinterpret_cast<uintptr_t>(node);
        const double encoded = std::bit_cast<double>(address);
        return jsi::Value(encoded);
      });
  addFunction(runtime, control, "freeTree", 1,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
        const YGNodeRef node = rawNode(args[0]);
        YGNodeFreeRecursive(node);
        return jsi::Value::undefined();
      });
  addFunction(runtime, control, "append", 3,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
        const YGNodeRef parent = rawNode(args[0]);
        const YGNodeRef child = rawNode(args[1]);
        const double index = args[2].getNumber();
        YGNodeInsertChild(parent, child, static_cast<size_t>(index));
        return jsi::Value::undefined();
      });
  const char *setterNames[] = {"width", "height", "minWidth", "maxWidth", "minHeight", "maxHeight"};
  using Setter = void (*)(YGNodeRef, float);
  const Setter setters[] = {YGNodeStyleSetWidth, YGNodeStyleSetHeight,
      YGNodeStyleSetMinWidth, YGNodeStyleSetMaxWidth, YGNodeStyleSetMinHeight, YGNodeStyleSetMaxHeight};
  for (size_t index = 0; index < 6; index++) {
    const Setter setter = setters[index];
    addFunction(runtime, control, setterNames[index], 2,
        [setter](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
          const YGNodeRef node = rawNode(args[0]);
          const double value = args[1].getNumber();
          setter(node, static_cast<float>(value));
          return jsi::Value::undefined();
        });
  }
  addFunction(runtime, control, "direction", 2,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
        const YGNodeRef node = rawNode(args[0]);
        const double value = args[1].getNumber();
        YGNodeStyleSetFlexDirection(node, static_cast<YGFlexDirection>(value));
        return jsi::Value::undefined();
      });
  addFunction(runtime, control, "align", 2,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
        const YGNodeRef node = rawNode(args[0]);
        const double value = args[1].getNumber();
        YGNodeStyleSetAlignItems(node, static_cast<YGAlign>(value));
        return jsi::Value::undefined();
      });
  addFunction(runtime, control, "justify", 2,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
        const YGNodeRef node = rawNode(args[0]);
        const double value = args[1].getNumber();
        YGNodeStyleSetJustifyContent(node, static_cast<YGJustify>(value));
        return jsi::Value::undefined();
      });
  addFunction(runtime, control, "layout", 1,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
        const YGNodeRef node = rawNode(args[0]);
        YGNodeCalculateLayout(node, 320, 640, YGDirectionLTR);
        return jsi::Value::undefined();
      });
  runtime.global().setProperty(runtime, "yogaJSI", std::move(control));
}

void installBenchmark(jsi::Runtime &runtime, const std::shared_ptr<UIManager> &uiManager,
                      const std::shared_ptr<ContextContainer> &contextContainer) {
  jsi::Object benchmark(runtime);
  addFunction(runtime, benchmark, "startSurface", 0,
      [uiManager, contextContainer](jsi::Runtime &, const jsi::Value &, const jsi::Value *, size_t) {
        LayoutContext context{};
        context.pointScaleFactor = 1;
        LayoutConstraints constraints{};
        constraints.minimumSize = {320, 640};
        constraints.maximumSize = {320, 640};
        constraints.layoutDirection = LayoutDirection::LeftToRight;
        auto tree = std::make_unique<ShadowTree>(1, constraints, context, *uiManager, *contextContainer);
        uiManager->startEmptySurface(std::move(tree));
        return jsi::Value::undefined();
      });
  addFunction(runtime, benchmark, "removeSurface", 0,
      [uiManager](jsi::Runtime &, const jsi::Value &, const jsi::Value *, size_t) {
        const auto &registry = uiManager->getShadowTreeRegistry();
        auto tree = registry.remove(1);
        return jsi::Value::undefined();
      });
  addFunction(runtime, benchmark, "now", 0,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *, size_t) { return jsi::Value(now()); });
  addFunction(runtime, benchmark, "collect", 0,
      [](jsi::Runtime &rt, const jsi::Value &, const jsi::Value *, size_t) {
        auto &instrumentation = rt.instrumentation();
        instrumentation.collectGarbage("yoga-benchmark-between-samples");
        return jsi::Value::undefined();
      });
  addFunction(runtime, benchmark, "thermal", 0,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *, size_t) {
        return jsi::Value(static_cast<double>(NSProcessInfo.processInfo.thermalState));
      });
  addFunction(runtime, benchmark, "layoutFabric", 1,
      [](jsi::Runtime &rt, const jsi::Value &, const jsi::Value *args, size_t) {
        auto node = shadowNode(rt, args[0]);
        auto &layoutable = dynamic_cast<const YogaLayoutableShadowNode &>(*node);
        auto &mutableNode = const_cast<YogaLayoutableShadowNode &>(layoutable);
        LayoutContext context{};
        context.pointScaleFactor = 1;
        LayoutConstraints constraints{};
        constraints.minimumSize = {320, 640};
        constraints.maximumSize = {320, 640};
        constraints.layoutDirection = LayoutDirection::LeftToRight;
        mutableNode.layoutTree(context, constraints);
        return jsi::Value::undefined();
      });
  addFunction(runtime, benchmark, "frames", 2,
      [](jsi::Runtime &rt, const jsi::Value &, const jsi::Value *args, size_t) {
        auto object = args[0].asObject(rt);
        auto nodes = object.asArray(rt);
        const size_t count = nodes.size(rt);
        const bool fabric = args[1].getBool();
        jsi::Array frames(rt, count * 4);
        for (size_t index = 0; index < count; index++) {
          auto value = nodes.getValueAtIndex(rt, index);
          double x, y, width, height;
          if (fabric) {
            auto node = shadowNode(rt, value);
            auto &layoutable = dynamic_cast<const LayoutableShadowNode &>(*node);
            const auto metrics = layoutable.getLayoutMetrics();
            x = metrics.frame.origin.x;
            y = metrics.frame.origin.y;
            width = metrics.frame.size.width;
            height = metrics.frame.size.height;
          } else {
            const YGNodeRef node = rawNode(value);
            x = YGNodeLayoutGetLeft(node);
            y = YGNodeLayoutGetTop(node);
            width = YGNodeLayoutGetWidth(node);
            height = YGNodeLayoutGetHeight(node);
          }
          frames.setValueAtIndex(rt, index * 4, x);
          frames.setValueAtIndex(rt, index * 4 + 1, y);
          frames.setValueAtIndex(rt, index * 4 + 2, width);
          frames.setValueAtIndex(rt, index * 4 + 3, height);
        }
        return jsi::Value(std::move(frames));
      });
  addFunction(runtime, benchmark, "traceLayout", 1,
      [](jsi::Runtime &, const jsi::Value &, const jsi::Value *args, size_t) {
        yoga::Event::reset();
        yogaElapsed = 0;
        yogaLayouts = 0;
        yogaMeasures = 0;
        yogaCachedLayouts = 0;
        if (args[0].getBool()) {
          yoga::Event::subscribe([](YGNodeConstRef, yoga::Event::Type type, yoga::Event::Data data) {
            if (type == yoga::Event::LayoutPassStart) {
              yogaStart = now();
            } else if (type == yoga::Event::LayoutPassEnd) {
              const double end = now();
              yogaElapsed += end - yogaStart;
              const auto &event = data.get<yoga::Event::LayoutPassEnd>();
              yogaLayouts += event.layoutData->layouts;
              yogaMeasures += event.layoutData->measures;
              yogaCachedLayouts += event.layoutData->cachedLayouts;
            }
          });
        }
        return jsi::Value::undefined();
      });
  addFunction(runtime, benchmark, "layoutTrace", 0,
      [](jsi::Runtime &rt, const jsi::Value &, const jsi::Value *, size_t) {
        jsi::Object result(rt);
        result.setProperty(rt, "yogaMs", yogaElapsed);
        result.setProperty(rt, "layouts", yogaLayouts);
        result.setProperty(rt, "measures", yogaMeasures);
        result.setProperty(rt, "cachedLayouts", yogaCachedLayouts);
        return jsi::Value(std::move(result));
      });
  addFunction(runtime, benchmark, "log", 1,
      [](jsi::Runtime &rt, const jsi::Value &, const jsi::Value *args, size_t) {
        auto value = args[0].asString(rt);
        const auto text = value.utf8(rt);
        NSLog(@"YOGA_BENCH %s", text.c_str());
        return jsi::Value::undefined();
      });
  benchmark.setProperty(runtime, "lowPowerMode", NSProcessInfo.processInfo.lowPowerModeEnabled == YES);
  runtime.global().setProperty(runtime, "bench", std::move(benchmark));
}

struct Runner : std::enable_shared_from_this<Runner> {
  std::shared_ptr<ContextContainer> context;
  std::shared_ptr<UIManager> uiManager;
  std::unique_ptr<facebook::hermes::HermesRuntime> runtime;
  void (^completion)(NSString *, NSString *);

  void next() {
    try {
      auto function = runtime->global().getPropertyAsFunction(*runtime, "runNext");
      const auto result = function.call(*runtime);
      if (result.getBool()) {
        auto read = runtime->global().getPropertyAsFunction(*runtime, "readResults");
        auto jsonValue = read.call(*runtime);
        auto string = jsonValue.asString(*runtime);
        const auto json = string.utf8(*runtime);
        NSString *text = [NSString stringWithUTF8String:json.c_str()];
        completion(text, nil);
      } else {
        auto self = shared_from_this();
        dispatch_time_t deadline = dispatch_time(DISPATCH_TIME_NOW, 10 * NSEC_PER_MSEC);
        dispatch_after(deadline, dispatch_get_main_queue(), ^{ self->next(); });
      }
    } catch (const std::exception &error) {
      NSString *text = [NSString stringWithUTF8String:error.what()];
      completion(nil, text);
    }
  }
};
}

void StartYogaBenchmark(void (^completion)(NSString *, NSString *)) {
  try {
    mach_timebase_info_data_t timebase;
    mach_timebase_info(&timebase);
    ticksToMilliseconds = static_cast<double>(timebase.numer) / timebase.denom / 1e6;
    auto flags = std::make_unique<ReactNativeFeatureFlagsOverridesOSSStable>();
    ReactNativeFeatureFlags::override(std::move(flags));
    auto runner = std::make_shared<Runner>();
    runner->completion = completion;
    runner->context = std::make_shared<ContextContainer>();
    runner->runtime = facebook::hermes::makeHermesRuntime();
    RuntimeExecutor executor = [](auto &&) { throw std::runtime_error("Unexpected scheduled React work"); };
    runner->uiManager = std::make_shared<UIManager>(executor, runner->context);
    ComponentDescriptorProviderRegistry providers;
    auto provider = concreteComponentDescriptorProvider<ViewComponentDescriptor>();
    providers.add(provider);
    ComponentDescriptorParameters parameters{
        .eventDispatcher = {}, .contextContainer = runner->context, .flavor = nullptr};
    auto registry = providers.createComponentDescriptorRegistry(parameters);
    runner->uiManager->setComponentDescriptorRegistry(registry);
    UIManagerBinding::createAndInstallIfNeeded(*runner->runtime, runner->uiManager);
    runner->runtime->evaluateSHUnit(sh_export_yoga);
    installControl(*runner->runtime);
    installBenchmark(*runner->runtime, runner->uiManager, runner->context);
    NSString *path = [NSBundle.mainBundle pathForResource:@"workload" ofType:@"js"];
    NSError *error = nil;
    NSString *source = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:&error];
    if (source == nil) {
      completion(nil, error.description);
      return;
    }
    const std::string code(source.UTF8String);
    auto buffer = std::make_shared<jsi::StringBuffer>(code);
    runner->runtime->evaluateJavaScript(buffer, "workload.js");
    runner->next();
  } catch (const std::exception &error) {
    NSString *text = [NSString stringWithUTF8String:error.what()];
    completion(nil, text);
  }
}
