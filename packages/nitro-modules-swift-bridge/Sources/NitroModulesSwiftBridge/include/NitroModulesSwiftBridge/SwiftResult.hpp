#pragma once

#include <NitroModulesAppleCxx/Result.hpp>

// The consuming translation unit includes the compiler-generated Swift definitions.
#ifndef SWIFT_SWIFT_H
#error Include your generated -Swift.h header before SwiftResult.hpp.
#endif

namespace margelo::nitro {

/**
 * Swift returns Result<void> and initializes the value only on success.
 * Swift owns the temporary storage; its generated bindings transfer T to C++.
 */
template <typename T, typename Initializer>
Result<T> withSwiftResult(Initializer&& initializer) {
  auto status = Result<void>::withValue();
  auto value = NitroModulesAppleSwift::tryMakeSwiftValue<T>([&](void* storage) {
    try {
      status = initializer(storage);
    } catch (...) {
      // Never unwind a C++ exception through Swift's temporary allocation scope.
      status = Result<void>::withError(std::current_exception());
    }
    return status.hasValue();
  });
  if (status.hasError()) [[unlikely]] {
    return Result<T>::withError(status.error());
  }
  return Result<T>::withValue(value.get());
}

} // namespace margelo::nitro
