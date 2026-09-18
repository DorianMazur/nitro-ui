//
//  HybridResponse.swift
//  ReactNitroNetworking
//
//  Created by Marc Rousavy on 18.09.26.
//

import NitroModulesAppleSwift
import Foundation

class HybridResponse: HybridResponseSpec {
  private let bytes: URLSession.AsyncBytes
  private let response: URLResponse
  
  private lazy var materializedData = Task<Data, Error> {
    var data = Data()

    let expected = response.expectedContentLength
    if expected > 0 {
      // Cap initial reservation size at 8MB to not explode memory
      let reservation = Int(min(expected, 8 * 1024 * 1024))
      data.reserveCapacity(reservation)
    }

    for try await byte in bytes {
      data.append(byte)
    }
    return data
  }
  private var data: Data {
    get async throws {
      return try await materializedData.value
    }
  }
  
  init(bytes: URLSession.AsyncBytes, response: URLResponse) {
    self.bytes = bytes
    self.response = response
  }
  
  func arrayBuffer() throws -> Promise<ArrayBuffer> {
    return Promise.async {
      // TODO: Maybe we can figure out a way to avoid copying `Data` here and instead map the `ArrayBuffer` zero-copy?
      let data = try await self.data
      return try ArrayBuffer.copy(data: data)
    }
  }
  
  func json() throws -> Promise<String> {
    return Promise.async {
      <#code#>
    }
  }
  
  func text() throws -> Promise<String> {
    return Promise.async {
      <#code#>
    }
  }
}
