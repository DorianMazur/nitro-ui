#pragma once

#include <NitroModulesCxx/NitroHash.hpp>
#include <algorithm>
#include <iterator>
#include <jsi/jsi.h>
#include <optional>
#include <string_view>

namespace margelo::nitro {

namespace detail {

  template <typename Char>
  inline bool stringChunkEquals(bool ascii, const void* data, size_t size, std::basic_string_view<Char> expected) {
    if (size != expected.size()) {
      return false;
    }
    if (size == 0) {
      return true;
    }
    if (ascii) {
      const auto* characters = static_cast<const char*>(data);
      return std::equal(characters, characters + size, expected.begin());
    }
    const auto* characters = static_cast<const char16_t*>(data);
    return std::equal(characters, characters + size, expected.begin());
  }

} // namespace detail

/**
 * Compare borrowed JS string data with a literal. Only access the data within
 * its callback, without calling back into the runtime while it is borrowed.
 */
template <typename Char, size_t N>
inline bool stringEquals(facebook::jsi::Runtime& runtime, const facebook::jsi::String& string, const Char (&literal)[N]) {
  std::basic_string_view expected(literal, N - 1);
  size_t offset = 0;
  bool matches = true;
  auto compareChunk = [&](bool ascii, const void* data, size_t size) {
    if (!matches || size == 0) {
      return;
    }
    if (size > expected.size() - offset) {
      matches = false;
      return;
    }
    matches = detail::stringChunkEquals(ascii, data, size, expected.substr(offset, size));
    offset += size;
  };
  string.getStringData(runtime, compareChunk);
  return matches && offset == expected.size();
}

/**
 * Look up an enum by the hash of its UTF-16 code units, then verify the literal.
 * The matcher must only use the supplied equality function, without accessing
 * the runtime. Usually the whole string is borrowed in one callback, allowing
 * both hashing and exact comparison before releasing that data.
 *
 * For ropes, keep hashing across chunks and do the comparison in a second pass.
 * ASCII and UTF-16 code units hash identically; even split surrogate pairs need
 * no buffering or transcoding. No borrowed pointers escape their callback.
 */
template <typename Enum, typename Match>
inline std::optional<Enum> matchString(facebook::jsi::Runtime& runtime, const facebook::jsi::String& string, Match match) {
  uint64_t hash = hashString(u"");
  size_t chunks = 0;
  std::optional<Enum> result;
  auto readChunk = [&](bool ascii, const void* data, size_t size) {
    if (size == 0) {
      return;
    }
    if (ascii) {
      hash = hashString(static_cast<const char*>(data), size, hash);
    } else {
      hash = hashString(static_cast<const char16_t*>(data), size, hash);
    }
    if (++chunks == 1) {
      result = match(hash, [&](const auto& literal) {
        return detail::stringChunkEquals(ascii, data, size, std::basic_string_view(literal, std::size(literal) - 1));
      });
    }
  };
  string.getStringData(runtime, readChunk);
  if (chunks == 1) {
    return result;
  }
  return match(hash, [&](const auto& literal) { return stringEquals(runtime, string, literal); });
}

} // namespace margelo::nitro
