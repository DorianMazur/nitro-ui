//
//  BorrowingReference.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 23.06.24.
//

#pragma once

#include <NitroModulesCxx/NitroDefines.hpp>
#include <NitroModulesCxx/NitroTypeInfo.hpp>
#include <NitroModulesCxx/ReferenceState.hpp>
#include <NitroModulesCxx/WeakReference.hpp>
#include <cstddef>
#include <memory>
#include <utility>

namespace margelo::nitro {

/**
 * A `BorrowingReference<T>` is a smart-pointer that holds a strong reference to a pointer.
 * You can have multiple `BorrowingReference<T>` instances point to the same pointer, as they internally keep a ref-count.
 * As opposed to a `shared_ptr<T>`, a `BorrowingReference<T>` can also be imperatively manually deleted, even if there
 * are multiple strong references still holding onto the pointer.
 * This is useful in cases where the `BorrowingReference` might keep a reference alive, but an external value holder
 * is actually responsible for truly deleting the underlying value - like a `jsi::Runtime` for a `jsi::Value`.
 *
 * A `BorrowingReference<T>` can be weakified, which gives the user a `WeakReference<T>`.
 * A `WeakReference<T>` can be locked to get a `BorrowingReference<T>` again, assuming it has not been deleted yet.
 */
template <typename T>
class BorrowingReference final {
public:
  BorrowingReference() = default;

  explicit BorrowingReference(T* NULLABLE value) : _value(value), _state(std::make_shared<ReferenceState>(std::unique_ptr<T>(value))) {}

  BorrowingReference(const BorrowingReference&) = default;
  BorrowingReference& operator=(const BorrowingReference&) = default;

  BorrowingReference(BorrowingReference&& ref) noexcept : _value(std::exchange(ref._value, nullptr)), _state(std::move(ref._state)) {}

  BorrowingReference& operator=(BorrowingReference&& ref) noexcept {
    if (this == &ref)
      return *this;

    _value = std::exchange(ref._value, nullptr);
    _state = std::move(ref._state);
    return *this;
  }

private:
  BorrowingReference(T* NULLABLE value, std::shared_ptr<ReferenceState> state) : _value(value), _state(std::move(state)) {}

  template <typename C>
  friend class BorrowingReference;

public:
  /**
   * Casts this `BorrowingReference<T>` to a `BorrowingReference<C>`.
   */
  template <typename C>
  BorrowingReference<C> as() {
    return BorrowingReference<C>(static_cast<C*>(_value), _state);
  }

public:
  /**
   * Get whether the `BorrowingReference<T>` is still pointing to a valid value, or not.
   */
  [[nodiscard]]
  inline bool hasValue() const {
    return _value != nullptr && !_state->isDeleted();
  }

  /**
   * Get a weak reference to this borrowing reference.
   */
  [[nodiscard]]
  WeakReference<T> weak() const {
    return WeakReference(*this);
  }

  /**
   * Delete and destroy the value this BorrowingReference is pointing to.
   * This can even be called if there are still multiple strong references to the value.
   */
  void destroy() {
    if (_state != nullptr) {
      _state->destroy();
      _value = nullptr;
    }
  }

public:
  // Dereference (*)
  inline T& operator*() const {
#ifdef NITRO_DEBUG
    if (!hasValue()) [[unlikely]] {
      std::string typeName = TypeInfo::getFriendlyTypename<T>(true);
      throw std::runtime_error("Tried to dereference (*) nullptr BorrowingReference<" + typeName + ">!");
    }
#endif
    return *_value;
  }

  // Dereference (->)
  inline T* NON_NULL operator->() const {
#ifdef NITRO_DEBUG
    if (!hasValue()) [[unlikely]] {
      std::string typeName = TypeInfo::getFriendlyTypename<T>(true);
      throw std::runtime_error("Tried to dereference (->) nullptr BorrowingReference<" + typeName + ">!");
    }
#endif
    return _value;
  }

  // null-check (bool)
  explicit inline operator bool() const {
    return hasValue();
  }
  // null-check (== nullptr)
  inline bool operator==(std::nullptr_t) const {
    return !hasValue();
  }
  // null-check (!= nullptr)
  inline bool operator!=(std::nullptr_t) const {
    return hasValue();
  }

  // comparison (== *)
  inline bool operator==(T* NULLABLE other) const {
    return _value == other;
  }
  // comparison (!= *)
  inline bool operator!=(T* NULLABLE other) const {
    return _value != other;
  }

  // comparison (== BorrowingReference<T>)
  inline bool operator==(const BorrowingReference<T>& other) const {
    return _value == other._value;
  }
  // comparison (!= BorrowingReference<T>)
  inline bool operator!=(const BorrowingReference<T>& other) const {
    return _value != other._value;
  }

public:
  friend class WeakReference<T>;

private:
  T* NULLABLE _value = nullptr;
  std::shared_ptr<ReferenceState> _state;
};

} // namespace margelo::nitro

#include <NitroModulesCxx/WeakReference+Borrowing.hpp>
