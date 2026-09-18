import { View, Text } from "react-nitro-renderer";
import { add } from "./hermesFFI";
import type { BenchmarkResult } from "./benchmarkHermesFFI";

export function App({ benchmark }: { benchmark: BenchmarkResult }) {
  const result = add(20, 22);
  const message = `Hermes FFI: 20 + 22 = ${result}`;
  const jsMs = benchmark.js.medianMs.toFixed(2);
  const ffiMs = benchmark.ffi.medianMs.toFixed(2);
  const jsNs = benchmark.js.nanosecondsPerIteration.toFixed(1);
  const ffiNs = benchmark.ffi.nanosecondsPerIteration.toFixed(1);
  const ratio = benchmark.ffiOverJS.toFixed(2);
  const iterations = benchmark.iterations.toLocaleString("en-US");
  const rows = [
    message,
    `${iterations} calls × ${benchmark.rounds} rounds`,
    `JS add: ${jsMs} ms / batch`,
    `FFI add: ${ffiMs} ms / batch`,
    `JS: ${jsNs} ns | FFI: ${ffiNs} ns`,
    `FFI / JS time: ${ratio}×`,
    "Medians; includes loop + call cost",
  ];

  return (
    <View
      frame={{ x: 24, y: 100, width: 354, height: 280 }}
      backgroundColor={0xf2f2f2ff}
    >
      {rows.map((text, index) => (
        <Text key={index} frame={{ x: 12, y: 12 + index * 36, width: 330, height: 36 }}>
          {text}
        </Text>
      ))}
    </View>
  );
}
