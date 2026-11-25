internal import Foundation
internal import NitroModules

/// Starts a request before JavaScript runs. The first fetch with the same URL and
/// options takes ownership of the in-flight request and receives its result.
@_spi(StartupPrefetch)
public enum StartupPrefetch {
  private struct PendingRequest {
    let url: String
    let options: RequestOptions?
    let response: any Promise<any HybridResponseSpec>
  }

  private static let lock = NSLock()
  private static var pending: PendingRequest?

  /// Starts one request for this process. Repeating the same request before it
  /// is taken shares the pending work. A different pending request is an error.
  public static func start(url: String, options: RequestOptions? = nil) throws {
    try lock.withLock {
      if let pending {
        guard pending.url == url, pending.options == options else {
          throw RuntimeError("A different startup request is already pending.")
        }
        return
      }
      let response = try HybridNetworking.startFetch(url: url, options: options)
      pending = PendingRequest(url: url, options: options, response: response)
    }
  }

  static func take(url: String, options: RequestOptions?) -> (any Promise<any HybridResponseSpec>)? {
    return lock.withLock {
      guard let pending, pending.url == url, pending.options == options else { return nil }
      self.pending = nil
      return pending.response
    }
  }
}
