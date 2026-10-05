import NitroModulesAppleCxx

/// The initializer fills a prefix of the buffer and returns its initialized count.
/// It must not throw across Swift frames or retain the borrowed storage.
@_expose(Cxx)
public func makeSwiftArray<T>(
  _ count: Int, _ initializer: margelo.nitro.SwiftArrayBufferInitializer
) -> [T] {
  precondition(count >= 0)
  guard count != 0 else { return [] }
  return Array(unsafeUninitializedCapacity: count) { buffer, initializedCount in
    initializedCount = initializer.call(buffer.baseAddress!, MemoryLayout<T>.stride)
    precondition(initializedCount >= 0 && initializedCount <= count)
  }
}
