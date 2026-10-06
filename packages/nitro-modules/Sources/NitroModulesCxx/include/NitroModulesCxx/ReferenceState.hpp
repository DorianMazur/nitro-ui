//
//  ReferenceState.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 03.02.24.
//

#pragma once

#include <atomic>
#include <memory>
#include <mutex>

namespace margelo::nitro {

/**
 * Owns a value shared by `BorrowingReference`s and allows it to be destroyed before
 * the last reference is released. The original deleter is preserved across casts.
 */
class ReferenceState final {
public:
  template <typename T>
  explicit ReferenceState(std::unique_ptr<T> value)
      : _value(value.release(), [](const void* value) { delete static_cast<const T*>(value); }) {}

  bool isDeleted() const {
    return _isDeleted;
  }

  void destroy() {
    std::unique_lock lock(_mutex);
    _isDeleted = true;
    _value.reset();
  }

private:
  std::unique_ptr<const void, void (*)(const void*)> _value;
  std::atomic<bool> _isDeleted = false;
  std::mutex _mutex;
};

} // namespace margelo::nitro
