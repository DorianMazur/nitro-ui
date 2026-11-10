struct PrototypeRowSnapshot {
  let sequence: Int
  let animated: Bool
  let recordsById: [String: PrototypeRowRecord]
  let descriptors: [ListItemDescriptor]

  init(records: [PrototypeRowRecord], sequence: Int, animated: Bool) {
    self.sequence = sequence
    self.animated = animated
    var recordsById: [String: PrototypeRowRecord] = [:]
    var descriptors: [ListItemDescriptor] = []
    recordsById.reserveCapacity(records.count)
    descriptors.reserveCapacity(records.count)
    for record in records {
      let value = record.value
      recordsById[value.id] = record
      let descriptor = ListItemDescriptor(
        id: value.id,
        type: "row",
        version: record.revision,
        width: nil,
        height: nil
      )
      descriptors.append(descriptor)
    }
    self.recordsById = recordsById
    self.descriptors = descriptors
  }
}
