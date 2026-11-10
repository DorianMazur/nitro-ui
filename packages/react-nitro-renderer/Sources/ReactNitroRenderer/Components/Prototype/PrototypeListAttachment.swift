final class PrototypeListAttachment {
  let generation: Int
  let view: any HybridListViewSpec
  let renderer: PrototypeRowRenderer
  var appliedSnapshot: PrototypeRowSnapshot?
  var inFlight: PrototypeRowSnapshot?
  var renderRecords: [String: PrototypeRowRecord] = [:]
  var pendingAnimated: Bool?

  init(generation: Int, view: any HybridListViewSpec, renderer: PrototypeRowRenderer) {
    self.generation = generation
    self.view = view
    self.renderer = renderer
  }
}
