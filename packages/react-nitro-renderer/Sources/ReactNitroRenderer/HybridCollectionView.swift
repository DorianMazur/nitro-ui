import UIKit
import NitroModulesAppleSwift

class HybridCollectionView: HybridCollectionViewSpec, View {
  final class Collection: UICollectionView {
    weak var owner: HybridCollectionView?
    override func layoutSubviews() {
      owner?.updateItemSize()
      super.layoutSubviews()
    }
  }

  final class Cell: UICollectionViewCell {
    static var nextID = 0
    let cellID: Int
    let root = HybridView()
    weak var owner: HybridCollectionView?
    var itemIndex: Int?

    override init(frame: CGRect) {
      cellID = Self.nextID
      Self.nextID += 1
      super.init(frame: frame)
      contentView.addSubview(root.view)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) is unsupported") }

    override func layoutSubviews() {
      super.layoutSubviews()
      if root.view.frame != contentView.bounds {
        root.view.frame = contentView.bounds
        if let itemIndex { owner?.render(cell: self, index: itemIndex) }
      }
    }
    override func prepareForReuse() {
      super.prepareForReuse()
      itemIndex = nil
    }
  }

  private final class DataSource: NSObject, UICollectionViewDataSource {
    weak var owner: HybridCollectionView?
    func collectionView(_ collectionView: UICollectionView, numberOfItemsInSection section: Int) -> Int {
      owner?.items.count ?? 0
    }
    func collectionView(_ collectionView: UICollectionView, cellForItemAt indexPath: IndexPath) -> UICollectionViewCell {
      guard let owner else { preconditionFailure("Collection owner was released") }
      let item = owner.items[indexPath.item]
      let cell = collectionView.dequeueReusableCell(withReuseIdentifier: item.type, for: indexPath) as! Cell
      cell.owner = owner
      cell.itemIndex = indexPath.item
      cell.root.view.frame = CGRect(origin: .zero, size: owner.flow.itemSize)
      owner.render(cell: cell, index: indexPath.item)
      return cell
    }
  }

  let view: Collection
  let yogaNode = YGNode()
  private let flow: UICollectionViewFlowLayout
  private let dataSource = DataSource()
  private var registeredTypes = Set<String>()

  override init() {
    flow = UICollectionViewFlowLayout()
    flow.minimumLineSpacing = 0
    flow.minimumInteritemSpacing = 0
    view = Collection(frame: .zero, collectionViewLayout: flow)
    super.init()
    view.owner = self
    dataSource.owner = self
    view.dataSource = dataSource
    view.backgroundColor = .clear
    view.contentInsetAdjustmentBehavior = .never
    view.isPrefetchingEnabled = false
    view.alwaysBounceVertical = true
  }

  var items: [CollectionItem] = [] {
    didSet {
      for item in items {
        if registeredTypes.insert(item.type).inserted {
          view.register(Cell.self, forCellWithReuseIdentifier: item.type)
        }
      }
      view.reloadData()
    }
  }
  var itemSize: Double = 60 { didSet { view.setNeedsLayout() } }
  var horizontal = false {
    didSet {
      flow.scrollDirection = horizontal ? .horizontal : .vertical
      view.alwaysBounceVertical = horizontal == false
      view.alwaysBounceHorizontal = horizontal
      view.setNeedsLayout()
    }
  }
  var contentInset = EdgeInsets(top: 0, right: 0, bottom: 0, left: 0) {
    didSet {
      view.contentInset = UIEdgeInsets(top: contentInset.top, left: contentInset.left, bottom: contentInset.bottom, right: contentInset.right)
      view.setNeedsLayout()
    }
  }
  var scrollIndicatorInsets = EdgeInsets(top: 0, right: 0, bottom: 0, left: 0) {
    didSet {
      view.scrollIndicatorInsets = UIEdgeInsets(top: scrollIndicatorInsets.top, left: scrollIndicatorInsets.left, bottom: scrollIndicatorInsets.bottom, right: scrollIndicatorInsets.right)
    }
  }
  var showsScrollIndicator = true {
    didSet {
      view.showsVerticalScrollIndicator = showsScrollIndicator
      view.showsHorizontalScrollIndicator = showsScrollIndicator
    }
  }
  var onRenderCell: (any Callback<(Double, Double, any HybridViewSpec), Void>)?

  private func updateItemSize() {
    let insets = view.contentInset
    let crossSize = horizontal
      ? view.bounds.height - insets.top - insets.bottom
      : view.bounds.width - insets.left - insets.right
    guard crossSize > 0, itemSize > 0 else { return }
    let size = horizontal
      ? CGSize(width: itemSize, height: crossSize)
      : CGSize(width: crossSize, height: itemSize)
    if flow.itemSize != size { flow.itemSize = size }
  }

  private func render(cell: Cell, index: Int) {
    guard items.indices.contains(index), let onRenderCell else { return }
    let id = Double(cell.cellID)
    let itemIndex = Double(index)
    onRenderCell.callSync(id, itemIndex, cell.root)
  }

  // UIKit already owns each cell root. React only owns its logical placement.
  func appendChild(child: any HybridViewSpec) throws {}
  func insertBefore(child: any HybridViewSpec, beforeChild: any HybridViewSpec) throws {}
  func removeChild(child: any HybridViewSpec) throws {}
}
