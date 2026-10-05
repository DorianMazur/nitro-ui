#pragma once

#include <NitroModulesAppleCxx/SwiftArrayBufferInitializer.hpp>
#include <cassert>
#include <cstdint>
#include <exception>
#include <limits>
#include <memory>
#include <stdexcept>
#include <type_traits>

namespace margelo::nitro {

// Converts directly into Swift-owned storage. The callback borrows the buffer,
// and Swift owns every element in its initialized prefix, including on failure.
template <typename ElementType, typename Generator>
static inline swift::Array<ElementType> makeSwiftArray(size_t length, Generator&& generate) {
  constexpr bool isPrimitive = std::is_same_v<ElementType, double> || std::is_same_v<ElementType, float> ||
                               std::is_same_v<ElementType, bool> || std::is_same_v<ElementType, int> ||
                               std::is_same_v<ElementType, int64_t> || std::is_same_v<ElementType, uint64_t>;
  if (length > static_cast<size_t>(std::numeric_limits<swift::Int>::max())) {
    throw std::length_error("Swift Array length exceeds Int.max");
  }
  struct Context {
    Generator& generate;
    size_t length;
    std::exception_ptr error;
  } context{generate, length, nullptr};
  SwiftArrayBufferInitializer initializer(&context, [](void* rawContext, void* data, size_t stride) noexcept -> size_t {
    auto& context = *static_cast<Context*>(rawContext);
    const size_t length = context.length;
    auto& generate = context.generate;
    if constexpr (isPrimitive) {
      // Swift's C++ primitive mappings have the same storage representation.
      assert(stride == sizeof(ElementType));
    }
    size_t initialized = 0;
    try {
      for (; initialized < length; ++initialized) {
        ElementType element = generate(initialized);
        if constexpr (isPrimitive) {
          std::construct_at(static_cast<ElementType*>(data) + initialized, element);
        } else {
          NitroModulesAppleSwift::initializeSwiftValue<ElementType>(static_cast<char*>(data) + initialized * stride, element);
        }
      }
    } catch (...) {
      context.error = std::current_exception();
    }
    return initialized;
  });
  auto result = NitroModulesAppleSwift::makeSwiftArray<ElementType>(static_cast<swift::Int>(length), initializer);
  if (context.error) {
    std::rethrow_exception(context.error);
  }
  return result;
}

} // namespace margelo::nitro
