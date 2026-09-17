import NitroModulesAppleSwift
import UIKit

class HybridExampleObject: HybridExampleObjectSpec {
  func getDeviceName() throws -> String {
    return UIDevice.current.name
  }
}
