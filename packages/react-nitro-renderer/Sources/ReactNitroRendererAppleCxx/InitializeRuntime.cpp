#include <ReactNitroRendererAppleCxx/InitializeRuntime.hpp>
#include <HermesYoga.h>
#include <hermes/hermes.h>

namespace margelo::nitro::renderer {

void initializeRuntime(facebook::hermes::HermesRuntime& runtime) {
  runtime.evaluateSHUnit(sh_export_yoga);
}

} // namespace margelo::nitro::renderer
