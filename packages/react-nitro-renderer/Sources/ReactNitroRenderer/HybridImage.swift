import UIKit

class HybridImage: HybridImageSpec, View {
  let view = UIImageView()
  let yogaNode = YGNode()
  private var request: URLSessionDataTask?
  private var requestID = UUID()
  private static let cache = NSCache<NSString, UIImage>()

  override init() {
    super.init()
    view.contentMode = .scaleAspectFill
    view.clipsToBounds = true
  }

  var source = ImageSource(uri: nil, systemName: nil, assetName: nil) {
    didSet { loadImage() }
  }
  var resizeMode: ImageResizeMode = .cover {
    didSet { view.contentMode = resizeMode == .cover ? .scaleAspectFill : .scaleAspectFit }
  }
  var tintColor: Double? {
    didSet {
      if let tintColor {
        let rgba = UInt32(tintColor)
        view.tintColor = UIColor(rgba: rgba)
      } else {
        view.tintColor = nil
      }
      applyRenderingMode()
    }
  }

  private func applyRenderingMode() {
    let mode: UIImage.RenderingMode = tintColor == nil ? .alwaysOriginal : .alwaysTemplate
    view.image = view.image?.withRenderingMode(mode)
  }

  private func loadImage() {
    request?.cancel()
    request = nil
    requestID = UUID()
    view.image = nil
    if let systemName = source.systemName {
      view.image = UIImage(systemName: systemName)
      applyRenderingMode()
      return
    }
    if let assetName = source.assetName {
      view.image = UIImage(named: assetName)
      applyRenderingMode()
      return
    }
    guard let uri = source.uri, let url = URL(string: uri) else { return }
    if url.isFileURL {
      view.image = UIImage(contentsOfFile: url.path)
      applyRenderingMode()
      return
    }
    let key = uri as NSString
    if let cached = Self.cache.object(forKey: key) {
      view.image = cached
      applyRenderingMode()
      return
    }
    let token = requestID
    request = URLSession.shared.dataTask(with: url) { [weak self] data, _, _ in
      guard let data, let image = UIImage(data: data) else { return }
      Self.cache.setObject(image, forKey: key)
      DispatchQueue.main.async {
        guard let self, self.requestID == token else { return }
        self.view.image = image
        self.applyRenderingMode()
      }
    }
    request?.resume()
  }

  deinit { request?.cancel() }
}
