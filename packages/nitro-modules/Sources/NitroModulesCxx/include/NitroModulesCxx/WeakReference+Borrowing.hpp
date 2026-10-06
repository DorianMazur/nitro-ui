//
//  WeakReference+Borrowing.hpp
//  react-native-nitro
//
//  Created by Marc Rousavy on 23.06.24.
//

#pragma once

#include <NitroModulesCxx/BorrowingReference.hpp>

namespace margelo::nitro {

template <typename T>
WeakReference<T>::WeakReference(const BorrowingReference<T>& ref) : _value(ref._value), _state(ref._state) {}

template <typename T>
BorrowingReference<T> WeakReference<T>::lock() const {
  std::shared_ptr<ReferenceState> state = _state.lock();
  if (state == nullptr || state->isDeleted()) {
    // return nullptr
    return BorrowingReference<T>();
  }

  return BorrowingReference<T>(_value, std::move(state));
}

} // namespace margelo::nitro
