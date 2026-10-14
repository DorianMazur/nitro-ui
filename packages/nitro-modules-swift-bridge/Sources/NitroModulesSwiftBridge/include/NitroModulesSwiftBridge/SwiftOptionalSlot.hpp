//
//  SwiftOptionalSlot.hpp
//  NitroModules
//

#pragma once

#include <optional>

// The consuming translation unit includes the compiler-generated Swift definitions.
#ifndef SWIFT_SWIFT_H
#error Include your generated -Swift.h header before SwiftOptionalSlot.hpp.
#endif

namespace margelo::nitro {

/**
 * An output slot that Swift fills, e.g. with a dictionary cursor's next entry.
 * Optional slots also support values without a default initializer.
 * C++ cannot create a swift::Optional of an imported C++ type because Swift does not export its
 * type metadata accessor, so those slots are std::optional.
 */
template <typename Slot>
struct SwiftOptionalSlot;

template <typename T>
struct SwiftOptionalSlot<swift::Optional<T>> {
  static inline swift::Optional<T> none() {
    return swift::Optional<T>::none();
  }

  static inline T get(const swift::Optional<T>& slot) {
    return slot.get();
  }
};

template <typename T>
struct SwiftOptionalSlot<std::optional<T>> {
  static inline std::optional<T> none() {
    return std::nullopt;
  }

  static inline const T& get(const std::optional<T>& slot) {
    return *slot;
  }
};

} // namespace margelo::nitro
