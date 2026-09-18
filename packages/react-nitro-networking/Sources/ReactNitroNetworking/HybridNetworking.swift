import NitroModulesAppleSwift
import Foundation

final class HybridNetworking: HybridNetworkingSpec {
  private let session = URLSession(configuration: .default)
  
  func fetch(url: String) throws -> Promise<any HybridResponseSpec> {
    guard let url = URL(string: url) else {
      throw RuntimeError("Invalid URL: \"\(url)\"")
    }
    return Promise.async { [session] in
      let (bytes, response) = try await session.bytes(from: url)
      return HybridResponse(bytes: bytes, response: response)
    }
  }
}
