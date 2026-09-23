#if DEBUG
import UIKit

final class LauncherViewController: UITableViewController {
  private let bundles: [SavedBundles.Entry]
  private let onOpen: (String) -> Void

  init(bundles: [SavedBundles.Entry], onClose: (() -> Void)?, onOpen: @escaping (String) -> Void) {
    self.bundles = bundles
    self.onOpen = onOpen
    super.init(style: .insetGrouped)
    title = "Saved Bundles"
    if let onClose {
      navigationItem.rightBarButtonItem = UIBarButtonItem(systemItem: .close, primaryAction: UIAction { _ in onClose() })
    }
  }

  required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }

  override func viewDidLoad() {
    super.viewDidLoad()
    tableView.register(UITableViewCell.self, forCellReuseIdentifier: "bundle")
  }

  override func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
    bundles.count
  }

  override func tableView(_ tableView: UITableView, titleForFooterInSection section: Int) -> String? {
    let status = "The dev server is unreachable. The app reloads when it connects."
    return bundles.isEmpty ? "\(status) No bundle is saved yet." : status
  }

  override func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
    let saved = bundles[indexPath.row]
    let age = RelativeDateTimeFormatter().localizedString(for: saved.savedAt, relativeTo: Date())
    let size = ByteCountFormatter.string(fromByteCount: Int64(saved.size), countStyle: .file)
    var content = UIListContentConfiguration.subtitleCell()
    content.text = saved.serverURL
    content.secondaryText = "Saved \(age) · \(size)"
    content.secondaryTextProperties.color = .secondaryLabel
    let cell = tableView.dequeueReusableCell(withIdentifier: "bundle", for: indexPath)
    cell.contentConfiguration = content
    cell.accessoryType = .disclosureIndicator
    return cell
  }

  override func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
    onOpen(bundles[indexPath.row].serverURL)
  }
}
#endif
