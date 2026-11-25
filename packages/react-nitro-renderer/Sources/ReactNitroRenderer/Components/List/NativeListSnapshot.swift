internal import NitroModules

struct NativeListSnapshot {
  let items: [ListItemDescriptor]
  let itemsById: [String: ListItemDescriptor]
  let indices: [String: Int]

  init(items: [ListItemDescriptor]) throws {
    var itemsById: [String: ListItemDescriptor] = [:]
    var indices: [String: Int] = [:]
    itemsById.reserveCapacity(items.count)
    indices.reserveCapacity(items.count)
    for (index, item) in items.enumerated() {
      guard itemsById[item.id] == nil else {
        throw RuntimeError("ListView snapshot contains a duplicate item identifier: \(item.id)")
      }
      itemsById[item.id] = item
      indices[item.id] = index
    }
    self.items = items
    self.itemsById = itemsById
    self.indices = indices
  }

  func pageStart(from item: Int, step: Int) -> Int {
    var start = item
    while start > 0 && items[start].continuesPreviousPage == true {
      start -= 1
    }
    guard step != 0 else { return start }
    var candidate = start + step
    while items.indices.contains(candidate) {
      if candidate == 0 || items[candidate].continuesPreviousPage != true { return candidate }
      candidate += step
    }
    return start
  }
}
