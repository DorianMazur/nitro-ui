<a href="https://nitro.margelo.com/docs/concepts/nitrogen">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="../../docs/static/img/banner-nitrogen-dark.png" />
    <source media="(prefers-color-scheme: light)" srcset="../../docs/static/img/banner-nitrogen-light.png" />
    <img alt="Nitrogen" src="../../docs/static/img/banner-nitrogen-light.png" />
  </picture>
</a>

<br />

**Nitrogen** is a code-generator that takes TypeScript interfaces and generates C++, Swift and Kotlin code and native bindings built on top of the [**react-native-nitro-modules**](../react-native-nitro-modules/) core APIs.

## Installation

Install [nitrogen](https://npmjs.org/nitrogen) as a `devDependency` in your Nitro Module:
```sh
npm i nitrogen -D
```

Then, generate your specs;

```sh
npx nitrogen
```

## Usage

See the [Nitrogen documentation](https://nitro.margelo.com/docs/concepts/nitrogen) for more information.

## Swift callback parameters

Direct callback parameters use `borrowing some InlineCallback<Arguments, Return> & ~Copyable & ~Escapable` in Swift. Calling one runs it synchronously within the native method:

```swift
func transform(callback: borrowing some InlineCallback<Double, Double> & ~Copyable & ~Escapable) throws -> Double {
  return try callback(42)
}
```

Call `.escape()` before storing a callback or capturing it in an escaping closure. The returned `Callback` supports `callSync`, `callAsync`, and `callAndForget`:

```swift
func listen(callback: borrowing some InlineCallback<(), Void> & ~Copyable & ~Escapable) throws {
  self.listener = callback.escape()
}
```

Callback properties, return values, callbacks passed into other callbacks, and callbacks inside optionals or collections keep their owning `Callback` representation in C++ and Swift.
