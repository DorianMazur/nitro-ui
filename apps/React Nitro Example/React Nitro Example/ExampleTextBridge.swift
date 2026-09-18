import Foundation

public final nonisolated class ExampleTextBridge {
  public static func setText(_ text: String) {
    DispatchQueue.main.async {
      ViewController.setExampleText(text)
    }
  }
}
