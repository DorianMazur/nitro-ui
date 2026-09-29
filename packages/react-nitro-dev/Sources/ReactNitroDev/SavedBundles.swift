import Foundation

/// Keeps the latest bundle from each dev server in the caches directory.
enum SavedBundles {
  struct Entry {
    let serverURL: String
    let savedAt: Date
    let size: Int
  }

  private static let directory = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("ReactNitroDev/Bundles", isDirectory: true)
  private static let clientDirectory = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
    .appendingPathComponent("ReactNitroDev/Clients", isDirectory: true)

  static func save(client: URL, app: URL, from serverURL: String) throws {
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    try FileManager.default.createDirectory(at: clientDirectory, withIntermediateDirectories: true)
    try Data(contentsOf: client, options: .mappedIfSafe).write(to: clientFile(for: serverURL), options: .atomic)
    try Data(contentsOf: app, options: .mappedIfSafe).write(to: file(for: serverURL), options: .atomic)
  }

  static func files(from serverURL: String) -> (client: URL, app: URL)? {
    let client = clientFile(for: serverURL)
    let app = file(for: serverURL)
    guard FileManager.default.fileExists(atPath: client.path),
          FileManager.default.fileExists(atPath: app.path) else { return nil }
    return (client, app)
  }

  /// Returns saved bundles, newest first.
  static func list() -> [Entry] {
    let keys: [URLResourceKey] = [.contentModificationDateKey, .fileSizeKey]
    let files = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: keys)) ?? []
    return files.compactMap { file in
      guard file.pathExtension == "js",
            let serverURL = file.deletingPathExtension().lastPathComponent.removingPercentEncoding,
            FileManager.default.fileExists(atPath: clientFile(for: serverURL).path),
            let values = try? file.resourceValues(forKeys: Set(keys)),
            let savedAt = values.contentModificationDate else { return nil }
      return Entry(serverURL: serverURL, savedAt: savedAt, size: values.fileSize ?? 0)
    }
    .sorted { $0.savedAt > $1.savedAt }
  }

  // Percent-encode the server URL so the file name can be read back.
  private static func file(for serverURL: String) -> URL {
    let name = serverURL.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? serverURL
    return directory.appendingPathComponent(name).appendingPathExtension("js")
  }

  private static func clientFile(for serverURL: String) -> URL {
    let name = serverURL.addingPercentEncoding(withAllowedCharacters: .alphanumerics) ?? serverURL
    return clientDirectory.appendingPathComponent(name).appendingPathExtension("js")
  }
}
