import NitroModulesAppleSwift
import UIKit

class HybridViewController: HybridViewControllerSpec, ViewController {
  let viewController = CustomViewController()
  
  class CustomViewController: UIViewController {
    var onLayoutListeners: [UUID: () -> Void] = [:]
    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }
    override func viewDidLayoutSubviews() {
      super.viewDidLayoutSubviews()
      for listener in onLayoutListeners.values { listener() }
    }

    private var onKeyPressedListeners: [UIKeyCommand: () -> Void] = [:]
    
    func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) -> ListenerSubscription {
      let command = UIKeyCommand(input: key,
                                 modifierFlags: modifiers.toUIKeyModifierFlags(),
                                 action: #selector(handleKeyCommand(_:)))
      self.onKeyPressedListeners[command] = onPress
      self.addKeyCommand(command)
      return ListenerSubscription(remove: Callback_void {
        self.removeKeyCommand(command)
        self.onKeyPressedListeners.removeValue(forKey: command)
      })
    }
    
    @objc func handleKeyCommand(_ command: UIKeyCommand) {
      guard let listener = onKeyPressedListeners[command] else { return }
      listener()
    }
  }

  lazy var rootView = HybridView(view: viewController.view)
  var view: any HybridViewSpec { rootView }

  func addOnLayoutListener(onLayout: any Callback<(), Void>) throws -> ListenerSubscription {
    let id = UUID()
    viewController.onLayoutListeners[id] = { onLayout.callSync() }
    let remove = Callback_void { [weak self] in
      self?.viewController.onLayoutListeners.removeValue(forKey: id)
    }
    return ListenerSubscription(remove: remove)
  }
  
  func present(other: any HybridViewControllerSpec, animated: Bool, completion: any Callback<(), Void>) throws {
    guard let otherViewController = other as? any ViewController else {
      throw RuntimeError("`other` is not of type `ViewController`!")
    }
    self.viewController.present(otherViewController.viewController,
                                animated: animated) {
      completion.callSync()
    }
  }
  
  func dismiss(animated: Bool, completion: any Callback<(), Void>) throws {
    self.viewController.dismiss(animated: animated) {
      completion.callSync()
    }
  }
  
  func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: any Callback<(), Void>) throws -> ListenerSubscription {
    self.viewController.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers) {
      onPress.callSync()
    }
  }
  
  func removeAllChildren() throws {
    for subview in viewController.view.subviews {
      subview.removeFromSuperview()
    }
  }
}
