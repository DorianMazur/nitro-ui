//
//  WeakReference.hpp
//  NitroModules
//
//  Created by Marc Rousavy on 21.06.24.
//

#pragma once

#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/ReferenceState.hpp>
#include <cstddef>
#include <memory>
#include <utility>

namespace margelo::nitro {

// forward-declaration to avoid duplicate symbols
template <typename T>
class BorrowingReference;

/**
 A `WeakReference<T>` is a weak reference to a pointer created by `BorrowingReference<T>`.
 It can be locked to gain a strong `BorrowingReference<T>` again if it has not been deleted yet.
 */
template <typename T>
class WeakReference final {
private:
  explicit WeakReference(const BorrowingReference<T>& ref);

public:
  WeakReference() = default;

  WeakReference(const WeakReference&) = default;
  WeakReference& operator=(const WeakReference&) = default;

  WeakReference(WeakReference&& ref) noexcept : _value(std::exchange(ref._value, nullptr)), _state(std::move(ref._state)) {}

  WeakReference& operator=(WeakReference&& ref) noexcept {
    if (this == &ref)
      return *this;

    _value = std::exchange(ref._value, nullptr);
    _state = std::move(ref._state);
    return *this;
  }

  /**
   * Try to lock the weak reference to a borrowing reference, or `nullptr` if it has already been deleted.
   */
  [[nodiscard]]
  BorrowingReference<T> lock() const;

public:
  friend class BorrowingReference<T>;

private:
  T* NULLABLE _value = nullptr;
  std::weak_ptr<ReferenceState> _state;
};

} // namespace margelo::nitro
