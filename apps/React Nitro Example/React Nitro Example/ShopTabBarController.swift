import UIKit

final class ShopTabBarController: UITabBarController {
  private let symbolSize = UIImage.SymbolConfiguration(pointSize: 18, weight: .semibold, scale: .medium)

  override func viewDidLoad() {
    super.viewDidLoad()
    overrideUserInterfaceStyle = .light
  }

  override func setViewControllers(_ controllers: [UIViewController]?, animated: Bool) {
    for controller in controllers ?? [] {
      let item: UITabBarItem = controller.tabBarItem
      item.accessibilityLabel = controller.title
      item.title = ""
      if let image = item.image?.applyingSymbolConfiguration(symbolSize) {
        item.image = image.withTintColor(.systemGray, renderingMode: .alwaysOriginal)
        item.selectedImage = image.withTintColor(.label, renderingMode: .alwaysOriginal)
      }
    }
    super.setViewControllers(controllers, animated: animated)
  }

  override func viewDidLayoutSubviews() {
    super.viewDidLayoutSubviews()
    let content = view.safeAreaLayoutGuide.layoutFrame
    var frame = tabBar.frame
    let width = min(content.width, 258)
    frame.size.width = width
    frame.origin.x = content.midX - width / 2
    if tabBar.frame != frame {
      tabBar.frame = frame
    }
  }
}
