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

  static func save(_ code: String, from serverURL: String) throws {
    try FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
    try Data(code.utf8).write(to: file(for: serverURL), options: .atomic)
  }

  static func read(from serverURL: String) throws -> String {
    try String(contentsOf: file(for: serverURL), encoding: .utf8)
  }

  /// Returns saved bundles, newest first.
  static func list() -> [Entry] {
    let keys: [URLResourceKey] = [.contentModificationDateKey, .fileSizeKey]
    let files = (try? FileManager.default.contentsOfDirectory(at: directory, includingPropertiesForKeys: keys)) ?? []
    return files.compactMap { file in
      guard file.pathExtension == "js",
            let serverURL = file.deletingPathExtension().lastPathComponent.removingPercentEncoding,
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
}
