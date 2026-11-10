final class PrototypeRowRecord {
  let value: PrototypeRowValue
  let revision: Double
  private var model: HybridPrototypeRow?

  init(value: PrototypeRowValue, revision: Double) {
    self.value = value
    self.revision = revision
  }

  func materialize() throws -> (model: HybridPrototypeRow, created: Bool) {
    if let model {
      return (model, false)
    }
    let model = try HybridPrototypeRow(value: value)
    self.model = model
    return (model, true)
  }
}
