#pragma once

#include <cstddef>

namespace margelo::nitro {

// A synchronous, non-owning callback which initializes a prefix of Swift-owned
// storage. It returns the initialized element count, including on failure.
class SwiftArrayBufferInitializer final {
public:
  using Callback = size_t (*)(void*, void*, size_t) noexcept;

  SwiftArrayBufferInitializer(void* context, Callback callback) : _context(context), _callback(callback) {}

  size_t call(void* data, size_t stride) const noexcept {
    return _callback(_context, data, stride);
  }

private:
  void* _context;
  Callback _callback;
};

} // namespace margelo::nitro
