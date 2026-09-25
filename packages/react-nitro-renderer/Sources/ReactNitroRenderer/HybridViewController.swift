import NitroModulesAppleSwift
#if os(macOS)
import AppKit
#else
import UIKit
#endif

class HybridViewController: HybridViewControllerSpec, ViewController {
  let viewController = CustomViewController()

  #if os(macOS)
  class CustomViewController: NSViewController {
    override func loadView() {
      // Without a layout engine, the window takes this size.
      view = FlippedView(frame: NSRect(x: 0, y: 0, width: 480, height: 360))
    }

    func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) -> ListenerSubscription {
      let flags = modifiers.toModifierFlags()
      let monitor = NSEvent.addLocalMonitorForEvents(matching: .keyDown) { [weak self] event in
        guard let self,
              event.window === self.view.window,
              event.charactersIgnoringModifiers == key,
              event.modifierFlags.intersection([.command, .option, .control, .shift]) == flags else {
          return event
        }
        onPress()
        return nil
      }
      return ListenerSubscription {
        if let monitor {
          NSEvent.removeMonitor(monitor)
        }
      }
    }
  }
  #else
  class CustomViewController: UIViewController {
    private var onKeyPressedListeners: [UIKeyCommand: () -> Void] = [:]
    
    func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) -> ListenerSubscription {
      let command = UIKeyCommand(input: key,
                                 modifierFlags: modifiers.toUIKeyModifierFlags(),
                                 action: #selector(handleKeyCommand(_:)))
      self.onKeyPressedListeners[command] = onPress
      self.addKeyCommand(command)
      return ListenerSubscription {
        self.removeKeyCommand(command)
        self.onKeyPressedListeners.removeValue(forKey: command)
      }
    }
    
    @objc func handleKeyCommand(_ command: UIKeyCommand) {
      guard let listener = onKeyPressedListeners[command] else { return }
      listener()
    }
  }
  #endif

  var view: any HybridViewSpec {
    return HybridView(view: viewController.view)
  }
  
  func present(other: any HybridViewControllerSpec, animated: Bool, completion: @escaping () -> Void) throws {
    guard let otherViewController = other as? any ViewController else {
      throw RuntimeError("`other` is not of type `ViewController`!")
    }
    #if os(macOS)
    self.viewController.presentAsSheet(otherViewController.viewController)
    completion()
    #else
    self.viewController.present(otherViewController.viewController,
                                animated: animated,
                                completion: completion)
    #endif
  }

  func dismiss(animated: Bool, completion: @escaping () -> Void) throws {
    #if os(macOS)
    // Like UIKit, dismiss what this controller presented, or else itself.
    if let presented = self.viewController.presentedViewControllers?.last {
      self.viewController.dismiss(presented)
    } else {
      self.viewController.dismiss(nil)
    }
    completion()
    #else
    self.viewController.dismiss(animated: animated,
                                completion: completion)
    #endif
  }
  
  func addOnKeyPressedListener(key: String, modifiers: [ModifierKey], onPress: @escaping () -> Void) throws -> ListenerSubscription {
    self.viewController.addOnKeyPressedListener(key: key,
                                                modifiers: modifiers,
                                                onPress: onPress)
  }
  
  func removeAllChildren() throws {
    for subview in viewController.view.subviews {
      subview.removeFromSuperview()
    }
  }
}
