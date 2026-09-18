//
//  JSRuntime.swift
//  React Nitro Example
//
//  Created by Marc Rousavy on 18.09.26.
//

import NitroModulesAppleSwift

public class JSRuntime {
  private var runtime: margelo.nitro.JSRuntime
  
  public init() {
    self.runtime = margelo.nitro.JSRuntime()
  }
  
  public func prepareJavaScript(fromFile path: String) -> margelo.nitro.PreparedJavaScript {
    return self.runtime.prepareJavaScriptFromFile(std.string(path))
  }
  
  public func runPreparedJavaScript(preparedJavaScript: margelo.nitro.PreparedJavaScript) throws -> String {
    let result = self.runtime.runPreparedJavaScript(preparedJavaScript)
    if result.hasError() {
      let error = result.getErrorStringified()
      throw RuntimeError(String(error))
    }
    let value = result.getResultStringified()
    return String(value)
  }
  
  public func runJavaScript(fromFile path: String) throws -> String {
    let result = self.runtime.runJavaScriptFromFile(std.string(path))
    if result.hasError() {
      let error = result.getErrorStringified()
      throw RuntimeError(String(error))
    }
    let value = result.getResultStringified()
    return String(value)
  }
}
