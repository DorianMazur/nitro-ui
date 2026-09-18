import { add as addFFI } from "./hermesFFI";

type Add = (left: number, right: number) => number;

interface TimingSummary {
  medianMs: number;
  minMs: number;
  maxMs: number;
  nanosecondsPerIteration: number;
}

interface Sample {
  first: "js" | "ffi";
  offset: number;
  jsMs: number;
  ffiMs: number;
  checksum: number;
}

export interface BenchmarkResult {
  iterations: number;
  rounds: number;
  warmupIterations: number;
  js: TimingSummary;
  ffi: TimingSummary;
  ffiOverJS: number;
  samples: Sample[];
}

declare global {
  var hermesFFIBenchmark: BenchmarkResult;
}

const WARMUP_ITERATIONS = 50_000;
const ROUNDS = 15;
const TARGET_BATCH_MS = 50;
const MAX_ITERATIONS = 16_000_000;

function addJS(left: number, right: number): number {
  return left + right;
}

// Both implementations use this exact loop and indirect function call. Inputs
// vary, and the result is consumed and checked outside the measured interval.
function runBatch(add: Add, iterations: number, offset: number): number {
  let checksum = 0;
  for (let index = 0; index < iterations; index++) {
    const sum = add(index & 1023, offset);
    checksum += sum;
  }
  return checksum;
}

function expectedChecksum(iterations: number, offset: number): number {
  const fullBlocks = Math.floor(iterations / 1024);
  const remainder = iterations % 1024;
  const fullBlockSum = fullBlocks * 523_776;
  const remainderSum = remainder * (remainder - 1) / 2;
  return fullBlockSum + remainderSum + offset * iterations;
}

function measure(add: Add, iterations: number, offset: number): number {
  const start = performance.now();
  const checksum = runBatch(add, iterations, offset);
  const end = performance.now();
  const expected = expectedChecksum(iterations, offset);
  if (checksum !== expected) {
    throw new Error(`Benchmark checksum ${checksum} did not match ${expected}`);
  }
  return end - start;
}

function calibrate(): number {
  let iterations = WARMUP_ITERATIONS;
  while (true) {
    const jsMs = measure(addJS, iterations, 0.25);
    const ffiMs = measure(addFFI, iterations, 0.25);
    const slowestMs = Math.max(jsMs, ffiMs);
    if (slowestMs >= TARGET_BATCH_MS || iterations >= MAX_ITERATIONS) {
      return iterations;
    }
    iterations *= 2;
  }
}

function summarize(times: number[], iterations: number): TimingSummary {
  const sorted = [...times];
  sorted.sort((left, right) => left - right);
  const middleIndex = Math.floor(sorted.length / 2);
  const medianMs = sorted[middleIndex]!;
  const nanosecondsPerIteration = medianMs * 1_000_000 / iterations;
  return {
    medianMs,
    minMs: sorted[0]!,
    maxMs: sorted[sorted.length - 1]!,
    nanosecondsPerIteration,
  };
}

export function benchmarkHermesFFI(): BenchmarkResult {
  // Exercise both paths before calibration and measurement, including lazy
  // compilation of the interpreted function and initialization of the timer.
  for (let round = 0; round < 4; round++) {
    measure(addJS, WARMUP_ITERATIONS, 0.25);
    measure(addFFI, WARMUP_ITERATIONS, 0.25);
  }

  const iterations = calibrate();
  const samples: Sample[] = [];
  const jsTimes: number[] = [];
  const ffiTimes: number[] = [];

  for (let round = 0; round < ROUNDS; round++) {
    const offset = round + 0.25;
    const jsFirst = round % 2 === 0;
    let jsMs: number;
    let ffiMs: number;
    if (jsFirst) {
      jsMs = measure(addJS, iterations, offset);
      ffiMs = measure(addFFI, iterations, offset);
    } else {
      ffiMs = measure(addFFI, iterations, offset);
      jsMs = measure(addJS, iterations, offset);
    }
    const checksum = expectedChecksum(iterations, offset);
    const first = jsFirst ? "js" : "ffi";
    samples.push({ first, offset, jsMs, ffiMs, checksum });
    jsTimes.push(jsMs);
    ffiTimes.push(ffiMs);
  }

  const js = summarize(jsTimes, iterations);
  const ffi = summarize(ffiTimes, iterations);
  return {
    iterations,
    rounds: ROUNDS,
    warmupIterations: WARMUP_ITERATIONS * 4,
    js,
    ffi,
    ffiOverJS: ffi.medianMs / js.medianMs,
    samples,
  };
}
