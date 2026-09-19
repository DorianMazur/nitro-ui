#pragma once

namespace facebook::hermes {
class HermesRuntime;
}

namespace margelo::nitro::renderer {

/** Initialize renderer bindings before application JavaScript runs. */
void initializeRuntime(facebook::hermes::HermesRuntime& runtime);

} // namespace margelo::nitro::renderer
