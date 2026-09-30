import Foundation
import NitroModulesAppleSwift
import Security

public enum SecureStorage {
  private static func query(key: String) -> [String: Any] {
    return [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "ReactNitro.SecureStorage",
      kSecAttrAccount as String: key,
    ]
  }

  public static func getString(key: String) throws -> String? {
    var request = query(key: key)
    request[kSecReturnData as String] = true
    request[kSecMatchLimit as String] = kSecMatchLimitOne
    var result: CFTypeRef?
    let status = SecItemCopyMatching(request as CFDictionary, &result)
    if status == errSecItemNotFound { return nil }
    guard status == errSecSuccess, let data = result as? Data else {
      throw RuntimeError("Keychain read failed (\(status))")
    }
    guard let value = String(data: data, encoding: .utf8) else {
      throw RuntimeError("Keychain entry is not UTF-8")
    }
    return value
  }

  public static func setString(key: String, value: String) throws {
    var request = query(key: key)
    let data = Data(value.utf8)
    let attributes: [String: Any] = [kSecValueData as String: data]
    let status = SecItemUpdate(request as CFDictionary, attributes as CFDictionary)
    if status == errSecItemNotFound {
      request[kSecValueData as String] = data
      request[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
      let added = SecItemAdd(request as CFDictionary, nil)
      if added != errSecSuccess { throw RuntimeError("Keychain write failed (\(added))") }
    } else if status != errSecSuccess {
      throw RuntimeError("Keychain update failed (\(status))")
    }
  }

  public static func remove(key: String) throws {
    let request = query(key: key)
    let status = SecItemDelete(request as CFDictionary)
    if status != errSecSuccess && status != errSecItemNotFound {
      throw RuntimeError("Keychain removal failed (\(status))")
    }
  }
}

final class HybridSecureStorage: HybridSecureStorageSpec {
  func getString(key: String) throws -> String? { return try SecureStorage.getString(key: key) }
  func setString(key: String, value: String) throws { try SecureStorage.setString(key: key, value: value) }
  func remove(key: String) throws { try SecureStorage.remove(key: key) }
}
