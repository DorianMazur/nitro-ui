#include "BenchmarkEnum.hpp"
#include "StringEnumFixture.hpp"
#include <hermes/hermes.h>
#include <jsi/decorator.h>

#include <algorithm>
#include <chrono>
#include <iostream>
#include <stdexcept>
#include <string_view>

using namespace facebook;
using namespace margelo::nitro;
using margelo::nitro::tests::BenchmarkEnum;
using margelo::nitro::tests::StringEnumFixture;

static void check(bool condition, const char* message) {
  if (!condition) {
    throw std::runtime_error(message);
  }
}

class StringRuntime final : public jsi::RuntimeDecorator<jsi::Runtime, jsi::Runtime> {
public:
  enum class Mode { Hermes, UTF16, Chunks, Fallback };
  explicit StringRuntime(jsi::Runtime& runtime, Mode mode) : RuntimeDecorator(runtime), mode(mode) {}

  size_t utf8Calls = 0;

  std::string utf8(const jsi::String& string) override {
    check(!inCallback, "Runtime reentry while string data is borrowed");
    ++utf8Calls;
    return RuntimeDecorator::utf8(string);
  }

  void getStringData(const jsi::String& string, void* context, void (*callback)(void*, bool, const void*, size_t)) override {
    check(!inCallback, "Nested getStringData call");
    if (mode == Mode::Hermes) {
      RuntimeDecorator::getStringData(string, context, callback);
      return;
    }
    if (mode == Mode::Fallback) {
      jsi::Runtime::getStringData(string, context, callback);
      return;
    }

    auto units = RuntimeDecorator::utf16(string);
    auto emit = [&](bool ascii, const void* data, size_t size) {
      inCallback = true;
      callback(context, ascii, data, size);
      inCallback = false;
    };
    emit(true, nullptr, 0);
    if (mode == Mode::UTF16) {
      emit(false, units.data(), units.size());
      std::fill(units.begin(), units.end(), 0xffff);
    } else {
      // One code unit per callback splits surrogate pairs. Alternate the
      // encoding of ASCII units to test mixed representations of the same text.
      for (size_t i = 0; i < units.size(); ++i) {
        if (units[i] <= 0x7f && i % 2 == 0) {
          char byte = static_cast<char>(units[i]);
          emit(true, &byte, 1);
          byte = 0;
        } else {
          emit(false, &units[i], 1);
        }
        units[i] = 0xffff;
      }
    }
    emit(false, nullptr, 0);
  }

private:
  Mode mode;
  bool inCallback = false;
};

template <size_t N>
static void roundTrip(StringRuntime& runtime, const char16_t (&literal)[N], StringEnumFixture expected) {
  const std::u16string_view text(literal, N - 1);
  jsi::Value value = jsi::String::createFromUtf16(runtime, text.data(), text.size());
  runtime.utf8Calls = 0;
  check(JSIConverter<StringEnumFixture>::canConvert(runtime, value), "Valid enum was rejected");
  check(JSIConverter<StringEnumFixture>::fromJSI(runtime, value) == expected, "Wrong enum case");
  check(runtime.utf8Calls == 0, "Matching allocated a UTF-8 string");
  auto returned = JSIConverter<StringEnumFixture>::toJSI(runtime, expected);
  check(returned.asString(runtime).utf16(runtime) == text, "Enum round-trip changed code units");
}

static void testStrings(StringRuntime& runtime) {
  roundTrip(runtime, u"", StringEnumFixture::EMPTY);
  roundTrip(runtime, u"a", StringEnumFixture::PREFIX);
  roundTrip(runtime, u"default", StringEnumFixture::ASCII);
  roundTrip(runtime, u"a-string-long-enough-to-exceed-small-string-storage", StringEnumFixture::LONG);
  roundTrip(runtime, u"café", StringEnumFixture::BMP);
  roundTrip(runtime, u"hello😀", StringEnumFixture::ASTRAL);
  roundTrip(runtime, u"aé😀z", StringEnumFixture::MIXED);
  roundTrip(runtime, u"a\0b", StringEnumFixture::NUL);
  roundTrip(runtime, u"\"\\\n\t", StringEnumFixture::ESCAPED);
  roundTrip(runtime, u"\xd800", StringEnumFixture::HIGH_SURROGATE);
  roundTrip(runtime, u"\xdc00", StringEnumFixture::LOW_SURROGATE);
  roundTrip(runtime,
            u"\xd800"
            u"abc",
            StringEnumFixture::HEX_AFTER_ESCAPE);

  for (const auto text : {u"ab", u"defaul", u"defaults", u"DEFAULT", u"cafe", u"cafe\u0301", u"\ufffd"}) {
    jsi::Value value = jsi::String::createFromUtf16(runtime, text, std::char_traits<char16_t>::length(text));
    runtime.utf8Calls = 0;
    check(!JSIConverter<StringEnumFixture>::canConvert(runtime, value), "Unknown enum was accepted");
    check(runtime.utf8Calls == 0, "canConvert allocated a UTF-8 string");
    bool threw = false;
    try {
      JSIConverter<StringEnumFixture>::fromJSI(runtime, value);
    } catch (const std::invalid_argument& error) {
      threw = std::string_view(error.what()).find("to enum StringEnumFixture - invalid value!") != std::string_view::npos;
    }
    check(threw, "Invalid enum did not retain its diagnostic");
  }
  for (const jsi::Value& value : {jsi::Value::undefined(), jsi::Value::null(), jsi::Value(1), jsi::Value(true)}) {
    check(!JSIConverter<StringEnumFixture>::canConvert(runtime, value), "Non-string enum was accepted");
  }

  const auto string = jsi::String::createFromAscii(runtime, "default");
  check(stringEquals(runtime, string, u"default"), "Exact comparison failed");
  check(!stringEquals(runtime, string, u"defaulx"), "Exact comparison ignored a differing code unit");
  check(!stringEquals(runtime, string, u"defaul"), "Exact comparison ignored a suffix");
  check(!stringEquals(runtime, string, u"defaults"), "Exact comparison ignored missing data");

  // Force a hash candidate to exercise collision rejection without needing
  // to find a pair of literals that collides under the current hash function.
  const auto collision =
      matchString<StringEnumFixture>(runtime, string, [](uint64_t, const auto& equals) -> std::optional<StringEnumFixture> {
        if (equals("defaulx")) {
          return StringEnumFixture::ASCII;
        }
        return std::nullopt;
      });
  check(!collision.has_value(), "A hash candidate bypassed exact comparison");
}

// The pre-change converter, kept here only as a benchmark baseline.
static BenchmarkEnum previousFromJSI(jsi::Runtime& runtime, const jsi::Value& value) {
  auto string = value.asString(runtime).utf8(runtime);
  switch (hashString(string)) {
    case hashString("default"):
      return BenchmarkEnum::SHORT;
    case hashString("user-interactive"):
      return BenchmarkEnum::MEDIUM;
    case hashString("a-string-long-enough-to-exceed-small-string-storage"):
      return BenchmarkEnum::LONG;
    case hashString("café"):
      return BenchmarkEnum::UNICODE;
    default:
      throw std::invalid_argument("Invalid benchmark enum");
  }
}

static jsi::Value previousToJSI(jsi::Runtime& runtime, BenchmarkEnum value) {
  switch (value) {
    case BenchmarkEnum::SHORT:
      return JSIConverter<std::string>::toJSI(runtime, "default");
    case BenchmarkEnum::MEDIUM:
      return JSIConverter<std::string>::toJSI(runtime, "user-interactive");
    case BenchmarkEnum::LONG:
      return JSIConverter<std::string>::toJSI(runtime, "a-string-long-enough-to-exceed-small-string-storage");
    case BenchmarkEnum::UNICODE:
      return JSIConverter<std::string>::toJSI(runtime, "café");
    default:
      throw std::invalid_argument("Invalid benchmark enum");
  }
}

template <typename Convert>
static double measureCreation(Convert convert, jsi::Runtime& runtime, BenchmarkEnum value) {
  constexpr size_t iterations = 1000000;
  auto start = std::chrono::steady_clock::now();
  for (size_t i = 0; i < iterations; ++i) {
    auto string = convert(runtime, value);
    check(string.isString(), "Invalid benchmark string");
  }
  auto elapsed = std::chrono::steady_clock::now() - start;
  return std::chrono::duration<double, std::nano>(elapsed).count() / iterations;
}

template <typename Convert>
static double measure(Convert convert, jsi::Runtime& runtime, const jsi::Value& value) {
  constexpr size_t iterations = 1000000;
  size_t sum = 0;
  auto start = std::chrono::steady_clock::now();
  for (size_t i = 0; i < iterations; ++i) {
    sum += static_cast<size_t>(convert(runtime, value));
  }
  auto elapsed = std::chrono::steady_clock::now() - start;
  check(sum == iterations * static_cast<size_t>(convert(runtime, value)), "Invalid benchmark result");
  return std::chrono::duration<double, std::nano>(elapsed).count() / iterations;
}

static void benchmark(jsi::Runtime& runtime) {
  for (const auto text : {"default", "user-interactive", "a-string-long-enough-to-exceed-small-string-storage", "café"}) {
    jsi::Value value = jsi::String::createFromUtf8(runtime, text);
    double previous[5];
    double current[5];
    for (size_t i = 0; i < 5; ++i) {
      previous[i] = measure(previousFromJSI, runtime, value);
      current[i] = measure(JSIConverter<BenchmarkEnum>::fromJSI, runtime, value);
    }
    std::sort(std::begin(previous), std::end(previous));
    std::sort(std::begin(current), std::end(current));
    std::cout << "fromJSI " << text << ": " << previous[2] << " -> " << current[2] << " ns/op (" << previous[2] / current[2] << "x)\n";

    const auto enumValue = JSIConverter<BenchmarkEnum>::fromJSI(runtime, value);
    for (size_t i = 0; i < 5; ++i) {
      previous[i] = measureCreation(previousToJSI, runtime, enumValue);
      current[i] = measureCreation(JSIConverter<BenchmarkEnum>::toJSI, runtime, enumValue);
    }
    std::sort(std::begin(previous), std::end(previous));
    std::sort(std::begin(current), std::end(current));
    std::cout << "toJSI " << text << ": " << previous[2] << " -> " << current[2] << " ns/op (" << previous[2] / current[2] << "x)\n";
  }
}

int main(int argc, char** argv) {
  try {
    auto hermes = facebook::hermes::makeHermesRuntime();
    for (auto mode :
         {StringRuntime::Mode::Hermes, StringRuntime::Mode::UTF16, StringRuntime::Mode::Chunks, StringRuntime::Mode::Fallback}) {
      StringRuntime runtime(*hermes, mode);
      testStrings(runtime);
    }
    std::cout << "String enum regression tests passed.\n";
    if (argc > 1 && std::string_view(argv[1]) == "--benchmark") {
      benchmark(*hermes);
    }
    return 0;
  } catch (const std::exception& error) {
    std::cerr << error.what() << '\n';
    return 1;
  }
}
