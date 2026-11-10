internal import NitroModules

final class HybridPrototypeDataSource: HybridPrototypeDataSourceSpec {
  private var records: [PrototypeRowRecord] = []
  private var attachment: PrototypeListAttachment?
  private var nextRevision = 1.0
  private var nextGeneration = 0
  private var nextSequence = 0
  private var materializedModels = 0

  override init() throws {
    try super.init()
  }

  var count: Double { Double(records.count) }
  var createdModels: Double { Double(materializedModels) }

  func replaceData(values: [PrototypeRowValue]) throws {
    var ids: Set<String> = []
    for value in values {
      try validateValue(value)
      guard ids.insert(value.id).inserted else {
        throw RuntimeError("PrototypeDataSource contains duplicate id: \(value.id)")
      }
    }
    var previous: [String: PrototypeRowRecord] = [:]
    for record in records {
      previous[record.value.id] = record
    }
    var next: [PrototypeRowRecord] = []
    next.reserveCapacity(values.count)
    for value in values {
      if let existing = previous[value.id], existing.value == value {
        next.append(existing)
      } else {
        let record = createRecord(value)
        next.append(record)
      }
    }
    records = next
    try publish(animated: false)
  }

  func insertItem(index: Double, value: PrototypeRowValue) throws {
    let position = try validIndex(index, insertion: true)
    try validateValue(value)
    try validateUnique(value.id)
    let record = createRecord(value)
    records.insert(record, at: position)
    try publish(animated: true)
  }

  func updateItem(index: Double, value: PrototypeRowValue) throws {
    let position = try validIndex(index)
    try validateValue(value)
    let previous = records[position]
    if previous.value.id != value.id {
      try validateUnique(value.id, replacing: position)
    }
    guard previous.value != value else { return }
    let record = createRecord(value)
    records[position] = record
    try publish(animated: true)
  }

  func updateItems(updates: [PrototypeRowUpdate]) throws {
    guard updates.isEmpty == false else { return }
    var valuesByIndex: [Int: PrototypeRowValue] = [:]
    for update in updates {
      let position = try validIndex(update.index)
      try validateValue(update.value)
      guard valuesByIndex[position] == nil else {
        throw RuntimeError("PrototypeDataSource contains duplicate update index: \(position)")
      }
      valuesByIndex[position] = update.value
    }
    var ids: Set<String> = []
    for (position, record) in records.enumerated() {
      let value = valuesByIndex[position] ?? record.value
      guard ids.insert(value.id).inserted else {
        throw RuntimeError("PrototypeDataSource contains duplicate id: \(value.id)")
      }
    }
    var changed = false
    for update in updates {
      let position = Int(update.index)
      if records[position].value != update.value {
        let record = createRecord(update.value)
        records[position] = record
        changed = true
      }
    }
    if changed {
      try publish(animated: true)
    }
  }

  func removeItem(index: Double) throws {
    let position = try validIndex(index)
    records.remove(at: position)
    try publish(animated: true)
  }

  func moveItem(fromIndex: Double, toIndex: Double) throws {
    let source = try validIndex(fromIndex)
    let target = try validIndex(toIndex)
    guard source != target else { return }
    let record = records.remove(at: source)
    records.insert(record, at: target)
    try publish(animated: true)
  }

  func getItem(index: Double) throws -> any HybridPrototypeRowSpec {
    let position = try validIndex(index)
    return try materialize(records[position])
  }

  func readItem(index: Double) throws -> PrototypeRowValue {
    let position = try validIndex(index)
    return records[position].value
  }

  func attachModels(
    view: any HybridListViewSpec,
    renderer: any Callback<(Double, any HybridViewSpec, any HybridPrototypeRowSpec, Double), Void>
  ) throws {
    try attach(view: view, renderer: .models(renderer))
  }

  func attachValues(
    view: any HybridListViewSpec,
    renderer: any Callback<(Double, any HybridViewSpec, PrototypeRowValue, Double), Void>
  ) throws {
    try attach(view: view, renderer: .values(renderer))
  }

  func detach() throws {
    guard let previous = attachment else { return }
    attachment = nil
    try previous.view.clearDataSource()
  }

  func dispose() {
    do {
      try detach()
    } catch {
      UIErrorHandler.report(error)
    }
    records.removeAll()
  }

  private func attach(view: any HybridListViewSpec, renderer: PrototypeRowRenderer) throws {
    try detach()
    nextGeneration += 1
    attachment = PrototypeListAttachment(generation: nextGeneration, view: view, renderer: renderer)
    try publish(animated: false)
  }

  private func createRecord(_ value: PrototypeRowValue) -> PrototypeRowRecord {
    let record = PrototypeRowRecord(value: value, revision: nextRevision)
    nextRevision += 1
    return record
  }

  private func materialize(_ record: PrototypeRowRecord) throws -> HybridPrototypeRow {
    let result = try record.materialize()
    if result.created {
      materializedModels += 1
    }
    return result.model
  }

  private func validIndex(_ index: Double, insertion: Bool = false) throws -> Int {
    let maximum = insertion ? records.count : records.count - 1
    guard index.isFinite, index.rounded(.towardZero) == index, index >= 0, index <= Double(maximum) else {
      throw RuntimeError("PrototypeDataSource index \(index) is outside 0...\(maximum)")
    }
    return Int(index)
  }

  private func validateUnique(_ id: String, replacing: Int? = nil) throws {
    for (position, record) in records.enumerated() {
      guard record.value.id != id || position == replacing else {
        throw RuntimeError("PrototypeDataSource contains duplicate id: \(id)")
      }
    }
  }

  private func validateValue(_ value: PrototypeRowValue) throws {
    guard value.score.isFinite else {
      throw RuntimeError("PrototypeDataSource score must be finite")
    }
  }

  private func publish(animated: Bool) throws {
    guard let attachment else { return }
    if attachment.inFlight != nil {
      attachment.pendingAnimated = animated
      return
    }
    nextSequence += 1
    let snapshot = PrototypeRowSnapshot(records: records, sequence: nextSequence, animated: animated)
    var renderRecords = attachment.appliedSnapshot?.recordsById ?? [:]
    for (id, record) in snapshot.recordsById {
      renderRecords[id] = record
    }
    attachment.renderRecords = renderRecords
    attachment.inFlight = snapshot
    let generation = attachment.generation
    let sequence = snapshot.sequence
    let renderer: any Callback<(Double, any HybridViewSpec, String, Double), Void> = .native {
      [weak self] cellId, container, id, index in
      try self?.render(cellId: cellId, container: container, id: id, index: index, generation: generation)
    }
    let completion: any Callback<(), Void> = .native { [weak self] in
      try self?.complete(generation: generation, sequence: sequence)
    }
    try attachment.view.applySnapshot(
      items: snapshot.descriptors,
      animated: snapshot.animated,
      renderer: renderer,
      onApplied: completion
    )
  }

  private func render(cellId: Double, container: any HybridViewSpec, id: String, index: Double, generation: Int) throws {
    guard let attachment, attachment.generation == generation else { return }
    guard let record = attachment.renderRecords[id] else {
      throw RuntimeError("PrototypeDataSource requested an item outside its snapshot: \(id)")
    }
    switch attachment.renderer {
    case .models(let renderer):
      let model = try materialize(record)
      let arguments: (Double, any HybridViewSpec, any HybridPrototypeRowSpec, Double) = (cellId, container, model, index)
      try renderer.callSync(arguments)
    case .values(let renderer):
      let arguments: (Double, any HybridViewSpec, PrototypeRowValue, Double) = (cellId, container, record.value, index)
      try renderer.callSync(arguments)
    }
  }

  private func complete(generation: Int, sequence: Int) throws {
    guard let attachment, attachment.generation == generation else { return }
    guard let snapshot = attachment.inFlight, snapshot.sequence == sequence else { return }
    attachment.appliedSnapshot = snapshot
    attachment.renderRecords = snapshot.recordsById
    attachment.inFlight = nil
    let pending = attachment.pendingAnimated
    attachment.pendingAnimated = nil
    if let pending {
      try publish(animated: pending)
    }
  }
}
