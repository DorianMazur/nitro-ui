import Foundation

// Nitro calls these synchronous methods on the runtime's main thread.
final class HybridDevErrors: @preconcurrency HybridDevErrorsSpec {
  @MainActor func configure(serverURL: String) throws {
    #if DEBUG
    guard let url = URL(string: serverURL), url.scheme == "http" || url.scheme == "https", url.host != nil else {
      throw URLError(.badURL)
    }
    ErrorSheet.shared.serverURL = url
    #endif
  }

  @MainActor func show(message: String, title: String) throws {
    DevErrors.show(message, title: title)
  }

  @MainActor func hide() throws {
    DevErrors.hide()
  }

  @MainActor func showBuildError(title: String, message: String) throws {
    DevErrors.showBuildError(message, title: title)
  }

  @MainActor func hideBuildError() throws {
    DevErrors.hideBuildError()
  }
}
