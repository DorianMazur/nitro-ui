//
//  HybridClass.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 07.08.24.
//

#include <NitroModulesCxx/HybridClass.hpp>
#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/NitroLogger.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>
#include <optional>

namespace margelo::nitro {

namespace {

  /**
   * Defines the non-configurable members of one class with the cached `Object.defineProperty`.
   * `Object.defineProperty` reads its descriptor synchronously, so one descriptor object is reused per attribute set.
   */
  class MemberDefiner final {
  public:
    explicit MemberDefiner(jsi::Runtime& runtime)
        : _runtime(runtime), _defineProperty(CommonGlobals::Object::getDefinePropertyFunction(runtime)) {}

    /** Defines a read-only data property. */
    void defineValue(const jsi::Object& object, const std::string& name, jsi::Value&& value, bool enumerable) {
      std::optional<jsi::Object>& descriptor = enumerable ? _enumerableValue : _hiddenValue;
      if (!descriptor.has_value()) {
        descriptor.emplace(_runtime);
        descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "configurable"), false);
        descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "enumerable"), enumerable);
        descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "writable"), false);
      }
      descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "value"), std::move(value));
      _defineProperty.call(_runtime, object, jsi::String::createFromAscii(_runtime, name), *descriptor);
    }

    /** Defines an enumerable accessor property, read-only unless `set` is given. */
    void defineAccessor(const jsi::Object& object, const std::string& name, jsi::Function&& get, std::optional<jsi::Function>&& set) {
      std::optional<jsi::Object>& descriptor = set.has_value() ? _getterSetter : _getter;
      if (!descriptor.has_value()) {
        descriptor.emplace(_runtime);
        descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "configurable"), false);
        descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "enumerable"), true);
      }
      descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "get"), std::move(get));
      if (set.has_value()) {
        descriptor->setProperty(_runtime, PropNameIDCache::get(_runtime, "set"), std::move(*set));
      }
      _defineProperty.call(_runtime, object, jsi::String::createFromAscii(_runtime, name), *descriptor);
    }

  private:
    jsi::Runtime& _runtime;
    const jsi::Function& _defineProperty;
    std::optional<jsi::Object> _enumerableValue;
    std::optional<jsi::Object> _hiddenValue;
    std::optional<jsi::Object> _getter;
    std::optional<jsi::Object> _getterSetter;
  };

} // namespace

const JSClass& HybridClass::getOrCreateJSClass(jsi::Runtime& runtime) const {
  // 1. Reuse both objects from this Runtime's cache.
  {
    auto cache = JSICache::getOrCreateCache(runtime);
    auto cached = cache.getClass(getId());
    if (cached != nullptr) {
      return *cached;
    }
  }

  // 2. Materialize the base first, then create this type's instance prototype.
  Logger::log(LogLevel::Info, "HybridClass", "Creating new JS prototype for \"%s\"...", _name.c_str());
  const JSClass* base = _base != nullptr ? &_base->getOrCreateJSClass(runtime) : nullptr;
  jsi::Object prototypeObject = base != nullptr ? jsi::Object::create(runtime, jsi::Value(runtime, base->prototype)) : jsi::Object(runtime);
  MemberDefiner definer(runtime);

  // 3. Add all Hybrid Methods to it
  for (const auto& [name, method] : getMethods()) {
    definer.defineValue(prototypeObject, name, method.toJSFunction(runtime), /* enumerable */ true);
  }

  // 4. Add all properties (getter + setter) to it
  for (const auto& [name, getter] : getGetters()) {
    std::optional<jsi::Function> setter;
    const auto& setterIterator = getSetters().find(name);
    if (setterIterator != getSetters().end()) {
      setter = setterIterator->second.toJSFunction(runtime);
    }
    definer.defineAccessor(prototypeObject, name, getter.toJSFunction(runtime), std::move(setter));
  }

  // 5. In DEBUG, add a __type info to the prototype object.
#ifdef NITRO_DEBUG
  std::string prototypeName = "Prototype<" + _name + ">";
  definer.defineValue(prototypeObject, "__type", jsi::String::createFromAscii(runtime, prototypeName), /* enumerable */ true);
#endif

  // 6. Create the constructor function.
  jsi::HostFunctionType constructor;
  size_t argumentCount = 0;
  if (_constructor.has_value()) {
    constructor = _constructor->getHostFunction();
    argumentCount = _constructor->getParamCount();
  } else {
    constructor = [name = _name](jsi::Runtime& runtime, const jsi::Value&, const jsi::Value*, size_t) -> jsi::Value {
      throw jsi::JSError(runtime, "HybridClass \"" + name + "\" has no public constructor.");
    };
  }
  auto constructorFunction = jsi::Function::createFromHostFunction(runtime, jsi::PropNameID::forUtf8(runtime, _name),
                                                                 static_cast<unsigned int>(argumentCount), std::move(constructor));

  // 7. Set the constructor's prototype to the base constructor to inherit static methods.
  if (base != nullptr) {
    constructorFunction.setPrototype(runtime, jsi::Value(runtime, base->constructor));
  }

  // 8. Add own static methods.
  for (const auto& [name, method] : _staticMethods) {
    definer.defineValue(constructorFunction, name, method.toJSFunction(runtime), /* enumerable */ false);
  }

  // 9. Link .prototype and .constructor for JavaScript.
  definer.defineValue(constructorFunction, "prototype", jsi::Value(runtime, prototypeObject), /* enumerable */ false);
  definer.defineValue(prototypeObject, "constructor", jsi::Value(runtime, constructorFunction), /* enumerable */ false);

  // 10. Freeze the completed instance prototype in debug builds.
#ifdef NITRO_DEBUG
  CommonGlobals::Object::freeze(runtime, prototypeObject);
#endif

  // 11. Publish one complete cache entry. Its references stay valid until Runtime teardown.
  auto cache = JSICache::getOrCreateCache(runtime);
  return cache.setClass(getId(), JSClass{std::move(prototypeObject), std::move(constructorFunction)});
}

} // namespace margelo::nitro
