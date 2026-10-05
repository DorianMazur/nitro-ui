import type { SwiftCallType } from './types/SwiftCallType.js'

interface SwiftArgument {
  type: SwiftCallType
  name: string
  value: string
}

export function withSwiftArguments(
  parameters: SwiftArgument[],
  returnType: string,
  body: (arguments_: string[]) => string
): string {
  const [first, ...rest] = parameters
  if (first == null) return body([])
  return first.type.withSwiftArgument(
    first.value,
    first.name,
    returnType,
    (argument) =>
      withSwiftArguments(rest, returnType, (arguments_) =>
        body([argument, ...arguments_])
      )
  )
}

export function withCppArguments(
  parameters: SwiftArgument[],
  body: (arguments_: string[]) => string,
  onError?: string
): string {
  const [first, ...rest] = parameters
  if (first == null) return body([])
  return first.type.withCppArgument(
    first.value,
    first.name,
    (argument) =>
      withCppArguments(
        rest,
        (arguments_) => body([argument, ...arguments_]),
        onError
      ),
    onError
  )
}
