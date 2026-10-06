//
//  JSICache.hpp
//  NitroModules
//
//  Created by Marc Rousavy on 20.06.24.
//

#pragma once

#include <NitroModulesCxx/BorrowingReference.hpp>
#include <NitroModulesCxx/NitroLogger.hpp>
#include <NitroModulesCxx/WeakReference.hpp>
#include <algorithm>
#include <jsi/jsi.h>
#include <memory>
#include <mutex>
#include <unordered_map>
#include <vector>

namespace margelo::nitro {

using namespace facebook;

class JSICacheReference;

/**
 * A `JSICache` can safely store `jsi::Value` instances (e.g. `jsi::Object` or
 * `jsi::Function`) inside `BorrowingReference<T>`.
 *
 * `jsi::Value`s are managed by a `jsi::Runtime`, and will be deleted if the `jsi::Runtime`
 * is deleted - even if there are still strong references to the `jsi::Value`.
 *
 * To access a `BorrowingReference<jsi::Value>` safely, make sure you are using it from
 * the same Thread that it was created on. This ensures that the `jsi::Runtime` cannot
 * delete it while you are still using it.
 */
class JSICache final : public jsi::NativeState {
public:
  ~JSICache();

public:
  JSICache(const JSICache&) = delete;
  JSICache(JSICache&&) = delete;

private:
  JSICache() = default;

public:
  /**
   Gets or creates a `JSICache` for the given `jsi::Runtime`.
   The returned `shared_ptr` should not be stored in
   If it can be locked, you can access data in the cache. Otherwise the Runtime has already been deleted.
   Do not hold the returned `shared_ptr` in memory, only use it in the calling function's scope.
   */
  [[nodiscard]]
  static JSICacheReference getOrCreateCache(jsi::Runtime& runtime);

private:
  friend class JSICacheReference;

private:
  std::mutex _mutex;
  std::vector<WeakReference<jsi::Value>> _valueCache;
  std::vector<WeakReference<jsi::Object>> _objectCache;
  std::vector<WeakReference<jsi::Function>> _functionCache;
  std::vector<WeakReference<jsi::WeakObject>> _weakObjectCache;
  std::vector<WeakReference<jsi::PropNameID>> _propNameIDCache;
  std::vector<WeakReference<jsi::ArrayBuffer>> _arrayBufferCache;

private:
  static inline std::unordered_map<jsi::Runtime*, std::weak_ptr<JSICache>> _globalCache;

private:
  static constexpr auto TAG = "JSICache";
};

class JSICacheReference final {
public:
  JSICacheReference() = delete;
  JSICacheReference(const JSICacheReference&) = delete;
  JSICacheReference(JSICacheReference&&) = delete;

  ~JSICacheReference() {
    _strongCache->_mutex.unlock();
  }

public:
  BorrowingReference<jsi::Value> makeShared(jsi::Value&& value) {
    return makeShared(_strongCache->_valueCache, std::move(value));
  }
  BorrowingReference<jsi::Object> makeShared(jsi::Object&& value) {
    return makeShared(_strongCache->_objectCache, std::move(value));
  }
  BorrowingReference<jsi::Function> makeShared(jsi::Function&& value) {
    return makeShared(_strongCache->_functionCache, std::move(value));
  }
  BorrowingReference<jsi::WeakObject> makeShared(jsi::WeakObject&& value) {
    return makeShared(_strongCache->_weakObjectCache, std::move(value));
  }
  BorrowingReference<jsi::PropNameID> makeShared(jsi::PropNameID&& value) {
    return makeShared(_strongCache->_propNameIDCache, std::move(value));
  }
  BorrowingReference<jsi::ArrayBuffer> makeShared(jsi::ArrayBuffer&& value) {
    return makeShared(_strongCache->_arrayBufferCache, std::move(value));
  }

private:
  template <typename T>
  static BorrowingReference<T> makeShared(std::vector<WeakReference<T>>& cache, T&& value) {
    if (cache.size() == cache.capacity()) [[unlikely]] {
      std::erase_if(cache, [](const WeakReference<T>& reference) { return reference.lock() == nullptr; });
      // Leave room for as many new entries as live ones, so pruning stays amortized O(1).
      cache.reserve(std::max(size_t(32), cache.size() * 2));
    }
    BorrowingReference<T> owning(new T(std::move(value)));
    cache.push_back(owning.weak());
    return owning;
  }

private:
  explicit JSICacheReference(const std::shared_ptr<JSICache>& cache) : _strongCache(cache) {
    _strongCache->_mutex.lock();
  }

private:
  std::shared_ptr<JSICache> _strongCache;

  friend class JSICache;
};

} // namespace margelo::nitro
