#if DEBUG
import Foundation
import ReactNitroRuntime

/// Owns the Debug runtime and the selected server across reloads.
@MainActor
public final class DevSession {
  public static let shared = DevSession()

  private var runtime = JSRuntime()
  private var loadTask: Task<Void, Never>?
  private var loadGeneration = 0
  private var onRuntimeSwap: (() -> Void)?
  var pendingServer: (url: String, useSavedBundle: Bool)?
  var session: (serverURL: String, fromCache: Bool, appLoaded: Bool)?

  private init() {}

  public func showLauncher(onRuntimeSwap: @escaping () -> Void) {
    self.onRuntimeSwap = onRuntimeSwap
    loadTask?.cancel()
    loadGeneration += 1
    DevLauncher.show { [weak self] url, useSavedBundle in
      self?.load(from: url, useSavedBundle: useSavedBundle)
    }
  }

  private func load(from serverURL: String, useSavedBundle: Bool) {
    loadTask?.cancel()
    loadGeneration += 1
    let generation = loadGeneration
    DevLauncher.hide()
    loadTask = Task { [weak self] in
      guard let self else { return }
      do {
        let load = try await DevBundleLoader.load(from: serverURL, useSavedBundle: useSavedBundle)
        guard Task.isCancelled == false, generation == self.loadGeneration else {
          DevBundleLoader.discard(load)
          return
        }
        guard let base = URL(string: serverURL) else { throw URLError(.badURL) }
        let next = JSRuntime()
        let client: URL
        let fromCache: Bool
        switch load {
        case .ready(let file, _, let saved):
          client = file
          fromCache = saved
        case .buildError(let file, _, _):
          client = file
          fromCache = false
        }
        DevLauncher.prepareSession(serverURL: serverURL, fromCache: fromCache)
        do {
          _ = try next.runJavaScript(fromFileURL: client, sourceURL: base.appendingPathComponent("client.js"))
        } catch {
          DevBundleLoader.discard(load)
          DevErrors.show(error.localizedDescription, title: "Dev Client Error")
          showLauncher(onRuntimeSwap: onRuntimeSwap ?? {})
          return
        }
        guard Task.isCancelled == false, generation == loadGeneration else {
          DevBundleLoader.discard(load)
          return
        }
        onRuntimeSwap?()
        runtime = next
        switch load {
        case .ready(_, let app, _):
          do {
            _ = try next.runJavaScript(fromFileURL: app, sourceURL: base.appendingPathComponent("app.js"))
            DevLauncher.markAppLoaded()
          } catch {
            DevBundleLoader.discard(load)
            DevErrors.show(error.localizedDescription, title: "Bundle Error")
            return
          }
          do {
            try await DevBundleLoader.save(load, from: serverURL)
          } catch {
            print("Could not cache Debug bundle:", error)
          }
        case .buildError(_, let title, let message):
          DevBundleLoader.discard(load)
          DevLauncher.showBuildError(message, title: title)
        }
      } catch {
        guard Task.isCancelled == false, generation == self.loadGeneration else { return }
        DevErrors.show(error.localizedDescription, title: "Dev Server Error")
        showLauncher(onRuntimeSwap: onRuntimeSwap ?? {})
      }
    }
  }
}
#endif
