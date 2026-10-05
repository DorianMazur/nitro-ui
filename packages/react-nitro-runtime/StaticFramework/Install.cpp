#include <ReactNitroStaticFramework/Install.hpp>
#include "ReactLanesMode.h"

#ifdef NDEBUG
extern "C" SHUnit* sh_export_nitro_framework(void);
#if NITRO_REACT_LANES
extern "C" SHUnit* sh_export_nitro_react_lanes(void);
#endif
#endif
namespace margelo::nitro {
void installStaticFramework(facebook::hermes::HermesRuntime& runtime) {
#ifdef NDEBUG
#if NITRO_REACT_LANES
  runtime.evaluateSHUnit(sh_export_nitro_react_lanes);
#endif
  runtime.evaluateSHUnit(sh_export_nitro_framework);
#endif
}
}
