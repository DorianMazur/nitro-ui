import NitroModulesAppleCxx

// Swift's whole-module lookup can miss C++-typed methods declared inside the enum.
extension RuntimeError {
  /**
   * Creates a new `RuntimeError` from the given C++ `std::exception`.
   */
  public static func from(cppError: std.exception_ptr) -> RuntimeError {
    let message = margelo.nitro.getExceptionMessage(cppError)
    return .error(withMessage: String(message))
  }
}
