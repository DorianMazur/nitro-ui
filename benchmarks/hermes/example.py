#!/usr/bin/env python3
"""Run the exact example app bundle with the mock host, separately from UIKit."""
import json
import os
from run import ROOT, WORK, HERE, HOST, run
from typed_lanes import LANES, MODES

extension = '''
let registeredRoot;
let controller;
host.Application = {
  registerRoot: callback => { registeredRoot = callback; },
  createViewController: () => {
    controller = createBenchmarkController();
    controller.addOnKeyPressedListener = () => {};
    return controller;
  },
  createWindow: (scene, viewController) => ({scene, viewController}),
  reloadRuntime: () => {},
};
globalThis.benchmark = function () {
  if (!registeredRoot) throw Error('Example did not register its root');
  registeredRoot({});
  (async function () {
    for (let i = 0; i < 10; i++) await new Promise(resolve => setTimeout(resolve, 0));
    const text = controller.view.children[0].children[0].children[0];
    if (text.text !== 'Yoga :)') throw Error('Example text was ' + text.text);
    if (text.frame.width !== 100 || text.frame.height !== 20) throw Error('Example has no Yoga frame');
    globalThis.benchmarkResult = 1;
  })().catch(error => {globalThis.benchmarkError = String(error);});
};
'''
source = WORK / 'example-host.js'
source.write_text((HERE / 'framework-host.js').read_text() + extension)
run([HOST / 'bin/hermesc', '-O', '-g0', '-emit-binary', '-out', WORK / 'example-host.hbc', source])
env = dict(os.environ, NITRO_BENCH_HOST=str(WORK / 'example-host.hbc'))
try:
    for mode in MODES:
        run(['bun', ROOT / 'packages/bundler/src/framework.ts', mode])
        run(['bun', ROOT / 'packages/bundler/src/build.ts', ROOT / 'apps/React Nitro Example/src/index.tsx', WORK / 'example.hbc', '--release', '--native-framework'])
        result = json.loads(run([LANES / mode, WORK / 'example.hbc', 'example', 1], env=env))
        assert result['checksum'] == 1, result
        print(mode + ': actual example bundle updated to Yoga :) with a Yoga frame (mock UIKit)')
finally:
    run(['bun', ROOT / 'packages/bundler/src/framework.ts', 'inline'])
