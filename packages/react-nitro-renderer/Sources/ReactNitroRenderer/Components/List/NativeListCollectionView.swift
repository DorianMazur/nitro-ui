internal import Dispatch
internal import NitroModules
internal import UIKit

final class NativeListCollectionView: UICollectionView {
  private let flowLayout: UICollectionViewFlowLayout
  private var diffableDataSource: UICollectionViewDiffableDataSource<Int, String>!
  private var snapshot: NativeListSnapshot?
  // UIKit can request outgoing identifiers until an animated snapshot finishes.
  private var itemsById: [String: ListItemDescriptor] = [:]
  private var indices: [String: Int] = [:]
  private var renderableIds: Set<String> = []
  private var registeredTypes: Set<String> = []
  private var nextCellId = 0.0
  private var cellRenderer: (any Callback<(Double, any HybridViewSpec, String, Double), Void>)?
  private var onApplied: (any Callback<(), Void>)?
  private var applyGeneration = 0
  private weak var bindingCell: NativeListCell?
  private var hasScheduledLayoutInvalidation = false
  private(set) var crossAxisSize: CGFloat = 0

  private var dragItemId: String?
  private var pageItemId: String?
  private var pageTargetOffset: CGPoint?
  var snapToItem = false {
    didSet {
      delegate = snapToItem ? self : nil
      decelerationRate = snapToItem ? .fast : .normal
      dragItemId = nil
      pageItemId = nil
      pageTargetOffset = nil
    }
  }

  init() {
    let layout = UICollectionViewFlowLayout()
    layout.minimumLineSpacing = 0
    layout.minimumInteritemSpacing = 0
    flowLayout = layout
    super.init(frame: .zero, collectionViewLayout: layout)
    backgroundColor = .clear
    contentInsetAdjustmentBehavior = .never
    diffableDataSource = UICollectionViewDiffableDataSource<Int, String>(collectionView: self) { [weak self] _, indexPath, itemId in
      return self?.makeCell(at: indexPath, itemId: itemId)
    }
  }

  required init?(coder: NSCoder) {
    fatalError("init(coder:) has not been implemented")
  }

  var isHorizontal: Bool {
    return flowLayout.scrollDirection == .horizontal
  }

  func setHorizontal(_ horizontal: Bool) {
    flowLayout.scrollDirection = horizontal ? .horizontal : .vertical
  }

  func disconnectRenderer() {
    dragItemId = nil
    pageItemId = nil
    pageTargetOffset = nil
    applyGeneration += 1
    cellRenderer = nil
    onApplied = nil
    snapshot = nil
    renderableIds.removeAll()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    // Self-sizing or appending items can move the destination while a page is settling.
    guard let pageTargetOffset, isTracking == false, isDecelerating == false else { return }
    guard let pageItemId, let path = diffableDataSource.indexPath(for: pageItemId) else { return }
    guard let target = alignedOffset(at: path), target != pageTargetOffset else { return }
    alignPage(to: target)
  }

  func updateFrame(_ frame: CGRect, estimatedItemSize: Double, contentPadding: UIEdgeInsets) -> Bool {
    let availableSize = isHorizontal
      ? frame.height - contentPadding.top - contentPadding.bottom
      : frame.width - contentPadding.left - contentPadding.right
    let nextCrossAxisSize = max(0, availableSize)
    let crossAxisChanged = crossAxisSize != nextCrossAxisSize
    crossAxisSize = nextCrossAxisSize
    if flowLayout.sectionInset != contentPadding {
      flowLayout.sectionInset = contentPadding
    }
    let previousEstimate = flowLayout.estimatedItemSize
    if crossAxisChanged || previousEstimate != .zero {
      let estimate = isHorizontal
        ? CGSize(width: estimatedItemSize, height: crossAxisSize)
        : CGSize(width: crossAxisSize, height: estimatedItemSize)
      if estimate != previousEstimate {
        flowLayout.estimatedItemSize = estimate
      }
    }
    self.frame = frame
    return crossAxisChanged
  }

  func apply(_ update: NativeListUpdate, crossAxisChanged: Bool) {
    applyGeneration += 1
    let generation = applyGeneration
    var nativeSnapshot = NSDiffableDataSourceSnapshot<Int, String>()
    nativeSnapshot.appendSections([0])
    let animated: Bool
    switch update {
    case .snapshot(let target, let shouldAnimate, let renderer, let completion):
      let currentSnapshot = diffableDataSource.snapshot()
      let currentIds = currentSnapshot.itemIdentifiers
      let retainedIds = Set(currentIds)
      var reconfiguredIds: [String] = []
      for item in target.items {
        if registeredTypes.insert(item.type).inserted {
          register(NativeListCell.self, forCellWithReuseIdentifier: item.type)
        }
        if retainedIds.contains(item.id) {
          let oldItem = snapshot?.itemsById[item.id]
          let oldIndex = snapshot?.indices[item.id]
          let indexChanged = oldIndex != target.indices[item.id]
          if crossAxisChanged || oldItem != item || indexChanged {
            reconfiguredIds.append(item.id)
          }
        }
        itemsById[item.id] = item
        indices[item.id] = target.indices[item.id]
        renderableIds.insert(item.id)
      }
      let identifiers = target.items.map { $0.id }
      nativeSnapshot.appendItems(identifiers)
      nativeSnapshot.reconfigureItems(reconfiguredIds)
      snapshot = target
      cellRenderer = renderer
      onApplied = completion
      animated = shouldAnimate
    case .clear:
      snapshot = nil
      cellRenderer = nil
      onApplied = nil
      renderableIds.removeAll()
      animated = false
    }
    if crossAxisChanged {
      flowLayout.invalidateLayout()
    }
    diffableDataSource.apply(nativeSnapshot, animatingDifferences: animated) { [weak self] in
      self?.snapshotApplied(generation: generation)
    }
    layoutIfNeeded()
  }

  func updateContentLayout(crossAxisChanged: Bool) {
    if crossAxisChanged {
      for visibleCell in visibleCells {
        guard let cell = visibleCell as? NativeListCell, let itemId = cell.itemId else { continue }
        bind(cell, itemId: itemId)
      }
      flowLayout.invalidateLayout()
    }
    layoutIfNeeded()
  }

  func contentSizeChanged(in cell: NativeListCell, from previousSize: CGSize, to size: CGSize) {
    guard bindingCell !== cell else { return }
    let mainAxisChanged = isHorizontal ? size.width != previousSize.width : size.height != previousSize.height
    guard mainAxisChanged else { return }
    guard hasScheduledLayoutInvalidation == false else { return }
    hasScheduledLayoutInvalidation = true
    // Yoga changes content bounds during React commit; UIKit must size the cells after it returns.
    DispatchQueue.main.async { [weak self] in
      guard let self else { return }
      self.hasScheduledLayoutInvalidation = false
      self.flowLayout.invalidateLayout()
    }
  }

  private func snapshotApplied(generation: Int) {
    guard applyGeneration == generation else { return }
    if let snapshot {
      itemsById = snapshot.itemsById
      indices = snapshot.indices
      renderableIds = Set(snapshot.indices.keys)
    } else {
      itemsById.removeAll()
      indices.removeAll()
    }
    let completion = onApplied
    onApplied = nil
    do {
      try completion?.callSync(())
    } catch {
      UIErrorHandler.report(error)
    }
  }

  private func makeCell(at indexPath: IndexPath, itemId: String) -> UICollectionViewCell {
    guard let item = itemsById[itemId] else {
      fatalError("ListView requested an item outside its native snapshot: \(itemId)")
    }
    let dequeuedCell = dequeueReusableCell(withReuseIdentifier: item.type, for: indexPath)
    let cell = dequeuedCell as! NativeListCell
    if cell.cellId == nil {
      cell.cellId = nextCellId
      nextCellId += 1
    }
    cell.itemId = itemId
    cell.collectionView = self
    bind(cell, itemId: itemId)
    return cell
  }

  private func bind(_ cell: NativeListCell, itemId: String) {
    guard let item = itemsById[itemId] else { return }
    bindingCell = cell
    defer { bindingCell = nil }
    var width = item.width
    var height = item.height
    if isHorizontal {
      height = height ?? Double(crossAxisSize)
    } else {
      width = width ?? Double(crossAxisSize)
    }
    cell.setLayoutConstraints(width: width, height: height)
    guard renderableIds.contains(itemId), let cellRenderer, let cellId = cell.cellId, let index = indices[itemId] else { return }
    let itemIndex = Double(index)
    let arguments: (Double, any HybridViewSpec, String, Double) = (cellId, cell.container, itemId, itemIndex)
    do {
      try cellRenderer.callSync(arguments)
    } catch {
      UIErrorHandler.report(error)
    }
  }
}

extension NativeListCollectionView: UICollectionViewDelegate {
  private func axisValue(_ point: CGPoint) -> CGFloat {
    return isHorizontal ? point.x : point.y
  }

  private func itemOffset(at indexPath: IndexPath) -> CGFloat? {
    guard let attributes = flowLayout.layoutAttributesForItem(at: indexPath) else { return nil }
    let frame = attributes.frame
    let inset = flowLayout.sectionInset
    if isHorizontal {
      if effectiveUserInterfaceLayoutDirection == .rightToLeft {
        return frame.maxX - bounds.width + inset.right
      }
      return frame.minX - inset.left
    }
    return frame.minY - inset.top
  }

  private func alignedOffset(at indexPath: IndexPath) -> CGPoint? {
    guard let offset = itemOffset(at: indexPath) else { return nil }
    let extent = isHorizontal ? contentSize.width - bounds.width : contentSize.height - bounds.height
    let end = max(0, extent)
    let start = max(0, offset)
    let target = min(start, end)
    return isHorizontal ? CGPoint(x: target, y: contentOffset.y) : CGPoint(x: contentOffset.x, y: target)
  }

  func scrollViewWillBeginDragging(_ scrollView: UIScrollView) {
    pageItemId = nil
    pageTargetOffset = nil
    let start = axisValue(contentOffset)
    var nearest: IndexPath?
    var shortest = CGFloat.infinity
    for indexPath in indexPathsForVisibleItems {
      guard let offset = itemOffset(at: indexPath) else { continue }
      let distance = abs(offset - start)
      if distance < shortest {
        nearest = indexPath
        shortest = distance
      }
    }
    dragItemId = nearest.flatMap { diffableDataSource.itemIdentifier(for: $0) }
  }

  func scrollViewWillEndDragging(_ scrollView: UIScrollView, withVelocity velocity: CGPoint,
                                 targetContentOffset: UnsafeMutablePointer<CGPoint>) {
    guard let dragItemId, let snapshot, let originIndex = snapshot.indices[dragItemId] else { return }
    let origin = IndexPath(item: originIndex, section: 0)
    self.dragItemId = nil
    let translation = panGestureRecognizer.translation(in: self)
    let travel = -axisValue(translation)
    let speed = axisValue(velocity)
    var step = 0
    if abs(speed) >= 0.25 {
      step = speed > 0 ? 1 : -1
    } else if abs(travel) >= 20 {
      step = travel > 0 ? 1 : -1
    }
    let last = numberOfItems(inSection: origin.section) - 1
    if isHorizontal && last > 0 {
      let neighbor = origin.item == last ? origin.item - 1 : origin.item + 1
      let neighborPath = IndexPath(item: neighbor, section: origin.section)
      if let here = itemOffset(at: origin), let there = itemOffset(at: neighborPath),
         (there < here) != (neighbor < origin.item) {
        step = -step
      }
    }
    let index = snapshot.pageStart(from: originIndex, step: step)
    let path = IndexPath(item: index, section: origin.section)
    guard let target = alignedOffset(at: path) else { return }
    pageItemId = snapshot.items[index].id
    let remaining = axisValue(target) - axisValue(contentOffset)
    if remaining * speed > 0 {
      pageTargetOffset = target
      targetContentOffset.pointee = target
    } else {
      // UIKit can jump to a target behind the finger. Animate that return after the drag ends.
      targetContentOffset.pointee = contentOffset
    }
  }

  func scrollViewDidEndDragging(_ scrollView: UIScrollView, willDecelerate decelerate: Bool) {
    guard pageTargetOffset == nil || decelerate == false else { return }
    guard let pageItemId else { return }
    guard let path = diffableDataSource.indexPath(for: pageItemId) else { return }
    guard let target = alignedOffset(at: path) else { return }
    alignPage(to: target)
  }

  func scrollViewDidEndDecelerating(_ scrollView: UIScrollView) {
    // Recheck the page position if self-sizing cells moved it during deceleration.
    setNeedsLayout()
  }

  func scrollViewShouldScrollToTop(_ scrollView: UIScrollView) -> Bool {
    pageItemId = nil
    pageTargetOffset = nil
    return true
  }

  private func alignPage(to target: CGPoint) {
    pageTargetOffset = target
    if contentOffset != target { setContentOffset(target, animated: true) }
  }
}
