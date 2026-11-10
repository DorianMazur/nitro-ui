internal import NitroModules

enum PrototypeRowRenderer {
  case models(any Callback<(Double, any HybridViewSpec, any HybridPrototypeRowSpec, Double), Void>)
  case values(any Callback<(Double, any HybridViewSpec, PrototypeRowValue, Double), Void>)
}
