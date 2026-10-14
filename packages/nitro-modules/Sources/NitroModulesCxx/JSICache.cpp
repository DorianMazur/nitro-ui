//
//  JSICache.cpp
//  NitroModules
//
//  Created by Marc Rousavy on 20.06.24.
//

#include <NitroModulesCxx/JSICache.hpp>
#include <NitroModulesCxx/CommonGlobals.hpp>
#include <NitroModulesCxx/JSIHelpers.hpp>
#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/PropNameIDCache.hpp>

namespace margelo::nitro {

template <typename T>
inline void destroyReferences(const std::vector<WeakReference<T>>& references) {
  for (auto& func : references) {
    BorrowingReference<T> reference = func.lock();
    if (reference) {
      // Destroy all functions that we might still have in cache, some callbacks and Promises may now become invalid.
      reference.destroy();
    }
  }
}

// Returns whether nothing is left of `runtime` in `caches`.
template <typename Cache>
inline bool eraseDestroyedReferences(std::unordered_map<jsi::Runtime*, Cache>& caches, jsi::Runtime* runtime) {
  auto found = caches.find(runtime);
  if (found == caches.end()) {
    return true;
  }
  // Lookups treat destroyed references like missing ones, so this only frees memory.
  std::erase_if(found->second, [](const auto& entry) { return entry.second == nullptr; });
  if (!found->second.empty()) {
    return false;
  }
  caches.erase(found);
  return true;
}

JSICache::~JSICache() {
  Logger::log(LogLevel::Info, TAG, "Destroying JSICache...");
  std::unique_lock lock(_mutex);

  destroyReferences(_valueCache);
  destroyReferences(_objectCache);
  destroyReferences(_functionCache);
  destroyReferences(_weakObjectCache);
  destroyReferences(_propNameIDCache);
  destroyReferences(_arrayBufferCache);
}

void JSICache::forgetDestroyedRuntimes(jsi::Runtime& runtime) {
  // Once a Runtime's JSICache has expired and ~JSICache has finished (e.g. after a reload), its PropNameIDCache and CommonGlobals
  // entries are dead. Skip `runtime`: our caller may still be using its entries.
  // Like all other accesses to these maps, this is not synchronized.
  for (auto it = _globalCache.begin(); it != _globalCache.end();) {
    if (it->first != &runtime && it->second.expired()) {
      bool namesGone = eraseDestroyedReferences(PropNameIDCache::_cache, it->first);
      bool functionsGone = eraseDestroyedReferences(CommonGlobals::_cache, it->first);
      if (namesGone && functionsGone) {
        it = _globalCache.erase(it);
        continue;
      }
      // Some references are still alive, e.g. because ~JSICache is still running on Hermes' finalizer Thread. Try again next time.
    }
    ++it;
  }
}

JSICacheReference JSICache::getOrCreateCache(jsi::Runtime& runtime) {
  auto found = _globalCache.find(&runtime);
  if (found != _globalCache.end()) [[likely]] {
    // Fast path: get weak_ptr to JSICache from our global list.
    std::weak_ptr<JSICache> weak = found->second;
    std::shared_ptr<JSICache> strong = weak.lock();
    if (strong) {
      // It's still alive! Return it
      return JSICacheReference(strong);
    }
    Logger::log(LogLevel::Warning, TAG, "JSICache was created, but it is no longer strong!");
  }

  // Cache doesn't exist yet.
  Logger::log(LogLevel::Info, TAG, "Creating new JSICache<T> for runtime %s..", getRuntimeId(runtime).c_str());
  forgetDestroyedRuntimes(runtime);
  // Create new cache
  std::shared_ptr<JSICache> nativeState(new JSICache());
  // Wrap it in a jsi::Value using NativeState
  jsi::Object cache(runtime);
  cache.setNativeState(runtime, nativeState);
  // Add it to our map of caches first, because the next `::defineGlobal(...)` call will already be using it (recursively)
  _globalCache[&runtime] = nativeState;
  try {
    // Call Object.defineProperty(global, ...) now with our cache (it internally already uses cache)
    CommonGlobals::defineGlobal(runtime, KnownGlobalPropertyName::JSI_CACHE, std::move(cache));
  } catch (...) {
    // If `defineGlobal(...)` failed, we should remove it from `_globalCache` so we don't have invalid caches.
    _globalCache.erase(&runtime);
    throw;
  }
  // Return it
  return JSICacheReference(nativeState);
}

} // namespace margelo::nitro
