#pragma once

#include <NitroModulesCxx/Callback.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter+Promise.hpp>
#include <NitroModulesSwiftBridge/SwiftConverter.hpp>

namespace margelo::nitro {

// Match the source signature's value/reference convention.
template <typename T>
using SwiftCallbackArgument = std::conditional_t<std::is_reference_v<T>, const typename SwiftConverter<std::remove_cvref_t<T>>::SwiftType&,
                                                 typename SwiftConverter<std::remove_cvref_t<T>>::SwiftType>;

template <typename CppCallback, typename SwiftCallback>
struct SwiftCallbackConverter;

template <typename R, typename... Args, typename SwiftResult, typename... SwiftArgs>
struct SwiftCallbackConverter<Callback<R(Args...)>, Callback<SwiftResult(SwiftArgs...)>> {
  using CppType = Callback<R(Args...)>;
  using SwiftType = Callback<SwiftResult(SwiftArgs...)>;

  static CppType fromSwift(const SwiftType& value) {
    if constexpr (std::is_same_v<CppType, SwiftType>) {
      return value;
    } else {
      return CppType::make(
          [value](Args... args) -> R {
            if constexpr (std::is_void_v<R>) {
              value.callSync(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::toSwift(args)...);
            } else {
              return SwiftConverter<R, SwiftResult>::fromSwift(
                  value.callSync(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::toSwift(args)...));
            }
          },
          [value](Args... args) {
            return SwiftConverter<Promise<R>, Promise<SwiftResult>>::fromSwift(
                value.callAsync(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::toSwift(args)...));
          },
          [value](Args... args) {
            value.callAndForget(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::toSwift(args)...);
          });
    }
  }

  static SwiftType toSwift(const CppType& value) {
    if constexpr (std::is_same_v<CppType, SwiftType>) {
      return value;
    } else {
      return SwiftType::make(
          [value](SwiftArgs... args) -> SwiftResult {
            if constexpr (std::is_void_v<R>) {
              value.callSync(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::fromSwift(args)...);
            } else {
              return SwiftConverter<R, SwiftResult>::toSwift(
                  value.callSync(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::fromSwift(args)...));
            }
          },
          [value](SwiftArgs... args) {
            return SwiftConverter<Promise<R>, Promise<SwiftResult>>::toSwift(
                value.callAsync(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::fromSwift(args)...));
          },
          [value](SwiftArgs... args) {
            value.callAndForget(SwiftConverter<std::remove_cvref_t<Args>, std::remove_cvref_t<SwiftArgs>>::fromSwift(args)...);
          });
    }
  }
};

template <typename R, typename... Args>
  requires requires { typename SwiftConverter<R>::SwiftType; } &&
           (requires { typename SwiftConverter<std::remove_cvref_t<Args>>::SwiftType; } && ...)
struct SwiftConverter<Callback<R(Args...)>> final
    : SwiftCallbackConverter<Callback<R(Args...)>, Callback<typename SwiftConverter<R>::SwiftType(SwiftCallbackArgument<Args>...)>> {};

template <typename R, typename... Args, typename SwiftResult, typename... SwiftArgs>
struct SwiftConverter<Callback<R(Args...)>, Callback<SwiftResult(SwiftArgs...)>> final
    : SwiftCallbackConverter<Callback<R(Args...)>, Callback<SwiftResult(SwiftArgs...)>> {};

} // namespace margelo::nitro
