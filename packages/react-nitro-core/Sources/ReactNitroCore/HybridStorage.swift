import CryptoKit
import Foundation
import MMKV
import NitroModulesAppleSwift

final class HybridStorage: HybridStorageSpec {
  private static let initialized = MMKV.initialize(rootDir: nil, logLevel: .none)

  func open(id: String) throws -> any HybridKeyValueStoreSpec {
    _ = Self.initialized
    let bytes = Data(id.utf8)
    let digest = SHA256.hash(data: bytes)
    let parts = digest.map { String(format: "%02x", $0) }
    let identifier = parts.joined()
    guard let store = MMKV(mmapID: identifier) else {
      throw RuntimeError("Could not open MMKV storage")
    }
    return HybridKeyValueStore(store: store)
  }
}

final class HybridKeyValueStore: HybridKeyValueStoreSpec {
  private let store: MMKV

  init(store: MMKV) {
    self.store = store
    super.init()
  }

  func getString(key: String) throws -> String? {
    return store.string(forKey: key)
  }

  func setString(key: String, value: String) throws {
    let saved = store.set(value, forKey: key)
    if saved == false { throw RuntimeError("Could not write to MMKV storage") }
  }

  func remove(key: String) throws {
    store.removeValue(forKey: key)
  }
}
