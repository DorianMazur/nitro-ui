import Foundation
@_spi(LocalDemo) @_spi(StartupPrefetch) import ReactNitroNetworking

struct ShopStartupRequest: Decodable {
  let url: String
  let method: String
  let headers: [String: String]
  let body: String

  static func configureFeedSession() {
    let sessionID = UUID().uuidString
    EndpointHeaders.set(["Session-Id": sessionID], for: "https://server.shop.app/graphql")
  }

  static func start() throws {
    guard let resource = Bundle.main.url(forResource: "shopFeedRequest", withExtension: "json") else {
      throw CocoaError(.fileNoSuchFile)
    }
    let data = try Data(contentsOf: resource)
    let request = try JSONDecoder().decode(Self.self, from: data)
    let options = RequestOptions(method: request.method, headers: request.headers, body: request.body)
    try StartupPrefetch.start(url: request.url, options: options)
  }
}
