import AppKit
import ReactNitroRenderer
import ReactNitroRuntime

@main
@MainActor
final class AppDelegate: NSObject, NSApplicationDelegate {
  private let runtime = JSRuntime(bundle: .module)
  private let scene = PlatformWindowScene()
  private var window: NSWindow?

  static func main() {
    let app = NSApplication.shared
    let delegate = AppDelegate()
    app.delegate = delegate
    // A bare executable has no Info.plist, so opt into a Dock icon and menu bar.
    app.setActivationPolicy(.regular)
    withExtendedLifetime(delegate) {
      app.run()
    }
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    do {
      let result = try runtime.runJavaScript(fromFile: "main.js")
      print("✅ JS returned:", result)
    } catch {
      print("❌ JS threw an error:", error)
    }

    RegisterRootCallback.registerScene(scene) { [weak self] result in
      do {
        let window = try result.get()
        self?.window = window
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        print("Window created! \(window)")
      } catch {
        print("Failed to create Window via JS `registerRoot(..)` callback! \(error.localizedDescription)")
      }
    }
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
    return true
  }
}
