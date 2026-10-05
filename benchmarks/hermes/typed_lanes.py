#!/usr/bin/env python3
"""Measure strict numeric types separately from the cost of splitting React lanes."""
import argparse
import hashlib
import json
import os
import re
import shutil
import statistics
import subprocess
from pathlib import Path
from run import ROOT, WORK, HERE, SOURCE, HOST, run
from framework import FRAMEWORK, NATIVE, YOGA, build as build_framework

LANES = WORK / 'lanes'
MODES = ['inline', 'untyped', 'typed']
NAMES = ['getHighestPriorityLanes', 'lanesToEventPriority']

def build():
    build_framework()
    LANES.mkdir(exist_ok=True)
    shutil.copy2(WORK / 'framework-native', LANES / 'inline')
    upstream = ROOT / 'packages/react-nitro-renderer/node_modules/react-reconciler/cjs/react-reconciler.production.js'
    reference = '\n'.join(re.search(r'^  function '+n+r'\(lanes\) \{.*?^  \}', upstream.read_text(), re.S | re.M).group() for n in NAMES)
    checks = '''
const reference = (function () { REFERENCE; return {getHighestPriorityLanes, lanesToEventPriority}; })();
const actual = globalThis.__nitroReactLanes;
const cases = [0, 1, 42, 2147483647, -2147483648, -1];
for (let i = 0; i < 31; i++) {
  cases.push(1 << i, (1 << i) | 42, ((1 << i) - 1) | 0);
}
let seed = 12345;
for (let i = 0; i < 100000; i++) {
  seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
  cases.push(seed & 2147483647);
}
for (let i = 0; i < cases.length; i++) {
  for (const name of ['getHighestPriorityLanes', 'lanesToEventPriority']) {
    if (actual[name](cases[i]) !== reference[name](cases[i])) throw Error(name + ' mismatch at ' + cases[i]);
  }
}
globalThis.benchmark = function (_, count) {
  let result = 0;
  for (let i = 0; i < count; i++) {
    const lanes = cases[i % cases.length];
    result = (result + actual.getHighestPriorityLanes(lanes) + actual.lanesToEventPriority(lanes)) | 0;
  }
  globalThis.benchmarkResult = result;
};
'''.replace('REFERENCE', reference)
    (LANES / 'check.js').write_text(checks)
    run([HOST / 'bin/hermesc', '-O', '-g0', '-emit-binary', '-out', LANES / 'check.hbc', LANES / 'check.js'])
    try:
        with (LANES / 'build.log').open('w') as log:
            for mode in ['untyped', 'typed']:
                run(['bun', ROOT / 'packages/bundler/src/framework.ts', mode])
                destination = LANES / (mode + '-code')
                destination.mkdir(exist_ok=True)
                for name in ['framework.c', 'framework.json', 'react-lanes.c']:
                    shutil.copy2(FRAMEWORK / name, destination / name)
                shutil.copy2(ROOT / '.build/static-framework/react-lanes.js', destination / 'react-lanes.js')
                types = ['-typed'] if mode == 'typed' else []
                with (destination / 'react-lanes.ir').open('w') as ir:
                    subprocess.run([str(HOST / 'bin/shermes'), *types, '-O', '-w', '-dump-ir', 'react-lanes.js'], cwd=destination, check=True, stdout=ir, stderr=log)
                flags = ['clang', '-O3', '-DNDEBUG', '-DSTATIC_HERMES', '-std=gnu11', '-fno-strict-aliasing', '-fno-strict-overflow',
                         '-I', SOURCE / 'include', '-I', NATIVE / 'lib/config']
                for name in ['framework', 'react-lanes']:
                    subprocess.run([str(a) for a in flags + ['-c', destination / (name + '.c'), '-o', destination / (name + '.o')]], check=True, stdout=log, stderr=log)
                subprocess.run([str(a) for a in flags + ['-S', destination / 'react-lanes.c', '-o', destination / 'react-lanes.s']], check=True, stdout=log, stderr=log)
                command = ['clang++', '-O3', '-DNDEBUG', '-DBENCH_FRAMEWORK', '-DNATIVE_FRAMEWORK', '-DBENCH_REACT_LANES', '-std=c++17', HERE / 'Runner.cpp',
                           WORK / 'yoga.o', WORK / 'yoga/libyogacore.a', destination / 'framework.o', destination / 'react-lanes.o',
                           '-I', SOURCE / 'API', '-I', SOURCE / 'API/jsi', '-I', SOURCE / 'public', '-I', SOURCE / 'include', '-I', NATIVE / 'lib/config',
                           '-L', NATIVE / 'lib', '-lhermesvm', f'-Wl,-rpath,{NATIVE / "lib"}', '-o', LANES / mode]
                subprocess.run([str(a) for a in command], check=True, stdout=log, stderr=log)
    finally:
        run(['bun', ROOT / 'packages/bundler/src/framework.ts', 'inline'])

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--skip-build', action='store_true')
    parser.add_argument('--build-only', action='store_true')
    parser.add_argument('--samples', type=int, default=15)
    parser.add_argument('--updates', type=int, default=5000)
    parser.add_argument('--calls', type=int, default=2000000)
    args = parser.parse_args()
    if not args.skip_build: build()
    if args.build_only: return
    env = dict(os.environ, NITRO_BENCH_HOST=str(WORK / 'framework-host.hbc'))
    result = {'metadata': {'samples': args.samples, 'warmups': 3, 'updates': args.updates, 'labels': 50, 'calls_per_helper': args.calls,
              'equivalence_cases_per_helper': 100099, 'runtime': 'pinned native-builtin Hermes 7e5dfcd5; Release; JIT off',
              'host': 'Apple M5 Max, macOS 27.0.1; same mock UIKit and real Yoga as framework.py',
              'typed_source_sha256': hashlib.sha256((ROOT / 'packages/react-nitro-renderer/static/react-lanes.js').read_bytes()).hexdigest(),
              'scope': 'only two reconciler functions typed; all other framework code untyped native; app stays bytecode'},
              'sizes': {}, 'render': {mode: [] for mode in MODES}, 'lanes': {mode: [] for mode in MODES[1:]}}
    for mode in MODES:
        result['sizes'][mode] = {'runner': (LANES / mode).stat().st_size}
        if mode != 'inline': result['sizes'][mode]['lanes_object'] = (LANES / (mode + '-code/react-lanes.o')).stat().st_size
    for case, modes, program, iterations in [('render', MODES, WORK / 'framework-app.hbc', args.updates), ('lanes', MODES[1:], LANES / 'check.hbc', args.calls)]:
        checksum = None
        for i in range(args.samples + 3):
            # Rotate the three-way comparison so the inline baseline is not always first.
            order = modes[i % len(modes):] + modes[:i % len(modes)]
            for mode in order:
                sample = json.loads(run([LANES / mode, program, case, iterations], env=env))
                if case == 'render': assert sample['checksum'] == args.updates * 50, sample
                if checksum is None: checksum = sample['checksum']
                assert sample['checksum'] == checksum, sample
                if i >= 3: result[case][mode].append(sample)
        print(case, {mode: statistics.median(s['work_ms'] for s in samples) for mode, samples in result[case].items()})
    (HERE / 'results/typed-lanes-m5-max.json').write_text(json.dumps(result, indent=2) + '\n')
    print(result['sizes'])

if __name__ == '__main__': main()
