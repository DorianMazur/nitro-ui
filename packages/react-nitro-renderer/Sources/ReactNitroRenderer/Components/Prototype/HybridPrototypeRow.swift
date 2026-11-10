internal import NitroModules

final class HybridPrototypeRow: HybridPrototypeRowSpec {
  private let value: PrototypeRowValue

  init(value: PrototypeRowValue) throws {
    self.value = value
    try super.init()
  }

  var id: String { value.id }
  var title: String { value.title }
  var subtitle: String { value.subtitle }
  var score: Double { value.score }

  func read() throws -> PrototypeRowValue {
    return value
  }
}
