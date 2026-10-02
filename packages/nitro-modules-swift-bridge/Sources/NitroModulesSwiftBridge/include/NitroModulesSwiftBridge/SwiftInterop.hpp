#pragma once

#ifndef SWIFT_SWIFT_H
#error Include the consuming module's generated Swift header before SwiftInterop.hpp.
#endif

#include <NitroModulesCxx/Promise.hpp>
#include <exception>
#include <memory>
#include <new>
#include <type_traits>

namespace margelo::nitro {

// Keep Swift ABI details here. In particular, Array/Optional C++ wrappers contain
// an OpaqueStorage pointer, rather than the Swift value's inline representation.
template <typename T>
auto* swiftValueWitnessTable() {
  auto metadata = ::swift::TypeMetadataTrait<T>::getTypeMetadata();
  auto address = reinterpret_cast<::swift::_impl::ValueWitnessTable**>(metadata) - 1;
#ifdef __arm64e__
  return reinterpret_cast<::swift::_impl::ValueWitnessTable*>(ptrauth_auth_data(
      reinterpret_cast<void*>(*address), ptrauth_key_process_independent_data, ptrauth_blend_discriminator(address, 11839)));
#else
  return *address;
#endif
}

template <typename T>
T copySwiftValue(const void* source) {
  if constexpr (::swift::_impl::isValueType<T>) {
    using Impl = typename ::swift::_impl::implClassFor<T>::type;
    return Impl::returnNewValue([&](void* destination) {
      swiftValueWitnessTable<T>()->initializeWithCopy(destination, const_cast<void*>(source),
                                                    ::swift::TypeMetadataTrait<T>::getTypeMetadata());
    });
  } else if constexpr (std::is_base_of_v<::swift::_impl::RefCountedClass, T>) {
    using Impl = typename ::swift::_impl::implClassFor<T>::type;
    return Impl::makeRetained(::swift::_impl::swift_retain(*static_cast<void* const*>(source)));
  } else {
    return *static_cast<const T*>(source);
  }
}

template <typename T>
void initializeSwiftValue(void* destination, const T& value) {
  if constexpr (::swift::_impl::isValueType<T>) {
    swiftValueWitnessTable<T>()->initializeWithCopy(destination, const_cast<void*>(::swift::_impl::getOpaquePointer(value)),
                                                  ::swift::TypeMetadataTrait<T>::getTypeMetadata());
  } else if constexpr (std::is_base_of_v<::swift::_impl::RefCountedClass, T>) {
    *static_cast<void**>(destination) = ::swift::_impl::_impl_RefCountedClass::copyOpaquePointer(value);
  } else {
    new (destination) T(value);
  }
}

// Swift initializes the destination only on success. On error, no value needs
// destruction. On success, transfer it into its C++ wrapper without copying it.
template <typename T, typename F>
T withSwiftResult(F&& call) {
  if constexpr (std::is_void_v<T>) {
    if (auto error = call(nullptr)) {
      std::rethrow_exception(error);
    }
  } else if constexpr (::swift::_impl::isValueType<T>) {
    using Impl = typename ::swift::_impl::implClassFor<T>::type;
    auto transfer = [&](char* storage) -> T {
      if (auto error = call(storage)) {
        std::rethrow_exception(error);
      }
      return Impl::returnNewValue([&](char* destination) { Impl::initializeWithTake(destination, storage); });
    };
    if constexpr (::swift::_impl::isOpaqueLayout<T>) {
      auto witness = swiftValueWitnessTable<T>();
      ::swift::_impl::OpaqueStorage storage(witness->size, witness->getAlignment());
      return transfer(storage.getOpaquePointer());
    } else {
      alignas(T) char storage[sizeof(T)];
      return transfer(storage);
    }
  } else if constexpr (std::is_base_of_v<::swift::_impl::RefCountedClass, T>) {
    using Impl = typename ::swift::_impl::implClassFor<T>::type;
    void* pointer = nullptr;
    if (auto error = call(&pointer)) {
      std::rethrow_exception(error);
    }
    return Impl::makeRetained(pointer);
  } else {
    alignas(T) unsigned char storage[sizeof(T)];
    if (auto error = call(storage)) {
      std::rethrow_exception(error);
    }
    T* value = std::launder(reinterpret_cast<T*>(storage));
    struct Destroy {
      T* value;
      ~Destroy() { std::destroy_at(value); }
    } destroy{value};
    return std::move(*value);
  }
}

template <typename T>
struct SwiftPromise final {
  static void resolve(const Promise<T>& promise, const void* value) {
    if constexpr (std::is_void_v<T>) {
      promise.resolve();
    } else {
      promise.resolve(copySwiftValue<T>(value));
    }
  }
  static void listen(const Promise<T>& promise, std::function<void(const void*)> listener) {
    if constexpr (std::is_void_v<T>) {
      promise.addOnResolvedListener([listener = std::move(listener)] { listener(nullptr); });
    } else {
      promise.addOnResolvedListener([listener = std::move(listener)](const T& value) {
        listener(::swift::_impl::getOpaquePointer(value));
      });
    }
  }
};

} // namespace margelo::nitro
