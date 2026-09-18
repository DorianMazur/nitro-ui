declare global {
  var hermesFFI: {
    add(left: number, right: number): number;
  };
}

// Installed by the compiled Hermes module before the app bundle runs.
export const add = globalThis.hermesFFI.add;

export function verifyHermesFFI(): void {
  const cases = [
    { left: 20, right: 22, expected: 42 },
    { left: -10, right: 3, expected: -7 },
    { left: 0.25, right: 0.5, expected: 0.75 },
    { left: 0, right: 0, expected: 0 },
  ];

  for (const { left, right, expected } of cases) {
    const actual = add(left, right);
    if (actual !== expected) {
      throw new Error(`Hermes FFI: ${left} + ${right} returned ${actual}, expected ${expected}`);
    }
  }

  console.log("Hermes FFI passed: positive, negative, fractional, and zero inputs.");
}
