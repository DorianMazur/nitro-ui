internal import NitroModules
internal import Foundation

@_spi(LocalDemo)
public enum EndpointHeaders {
  private static let lock = NSLock()
  private static var values: [String: [String: String]] = [:]

  public static func set(_ headers: [String: String], for url: String) {
    lock.withLock { values[url] = headers }
  }

  fileprivate static func get(for url: String) -> [String: String]? {
    lock.withLock { values[url] }
  }
}

final class HybridNetworking: HybridNetworkingSpec {
  static let session = URLSession(configuration: .default)

  static func fetch(url: String, options: RequestOptions?) throws -> any Promise<any HybridResponseSpec> {
    if let prefetched = StartupPrefetch.take(url: url, options: options) {
      return prefetched
    }
    return try startFetch(url: url, options: options)
  }

  static func startFetch(url: String, options: RequestOptions?) throws -> any Promise<any HybridResponseSpec> {
    let additionalHeaders = EndpointHeaders.get(for: url)
    guard let url = URL(string: url) else {
      throw RuntimeError("Invalid URL: \"\(url)\"")
    }
    var request = URLRequest(url: url)
    if let method = options?.method {
      request.httpMethod = method.uppercased()
    }
    request.allHTTPHeaderFields = options?.headers
    if let additionalHeaders {
      for (name, value) in additionalHeaders {
        request.setValue(value, forHTTPHeaderField: name)
      }
    }
    let headers = request.allHTTPHeaderFields
    if let body = options?.body {
      guard request.httpMethod != "GET", request.httpMethod != "HEAD" else {
        return .rejected(with: RuntimeError("GET and HEAD requests cannot have a body."))
      }
      if request.value(forHTTPHeaderField: "Content-Type") == nil {
        request.setValue("text/plain;charset=UTF-8", forHTTPHeaderField: "Content-Type")
      }
      request.httpBody = Data(body.utf8)
    }
    return .async { [session, request] in
      let delegate = NetworkingTaskDelegate(headers: headers)
      let (bytes, response) = try await session.bytes(for: request, delegate: delegate)
      if delegate.blockedRedirect {
        bytes.task.cancel()
        throw RuntimeError("Requests with headers cannot follow cross-origin redirects.")
      }
      return try HybridResponse(bytes: bytes, response: response, redirected: delegate.redirected)
    }
  }
}
