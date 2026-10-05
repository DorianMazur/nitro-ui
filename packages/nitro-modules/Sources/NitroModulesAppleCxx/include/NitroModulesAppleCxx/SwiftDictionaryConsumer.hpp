#pragma once

namespace margelo::nitro {

// Swift lends the concrete key and value for this synchronous call. The
// consumer copies them before returning, and returns false to stop iteration.
class SwiftDictionaryConsumer final {
public:
  using Callback = bool (*)(void*, const void*, const void*) noexcept;

  SwiftDictionaryConsumer(void* context, Callback callback) : _context(context), _callback(callback) {}

  bool call(const void* key, const void* value) const noexcept {
    return _callback(_context, key, value);
  }

private:
  void* _context;
  Callback _callback;
};

} // namespace margelo::nitro
