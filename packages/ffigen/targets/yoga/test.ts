import { readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { buildTarget, run } from '../../src/build';
import { yogaRoot } from './ffi.config';

const configPath = join(import.meta.dir, 'ffi.config.ts');
const target = await buildTarget(configPath);
const smokePath = join(import.meta.dir, 'smoke.ts');
const rendererTestPath = resolve(import.meta.dir, '../../../react-nitro-renderer/test/yoga-layout.ts');
// Type-check the smoke test and renderer against Yoga's generated public API.
await run([
  process.execPath, target.tsc, '--ignoreConfig', '--noEmit', '--strict',
  '--target', 'ES2020', '--module', 'preserve', '--moduleResolution', 'bundler',
  smokePath, rendererTestPath,
]);
// Build the Hermes runtime and console support needed to execute the tests.
await run([
  'cmake', '--build', target.hermesBuild, '--target', 'hermesvm', 'shermes_console',
  '--parallel', '8',
]);

const native = await readFile(target.nativePath, 'utf8');
const smoke = await readFile(smokePath, 'utf8');
const bundle = await Bun.build({ entrypoints: [rendererTestPath], format: 'iife', target: 'browser' });
if (bundle.success === false) throw new Error('Could not bundle the renderer layout test');
const output = bundle.outputs[0];
if (output === undefined) throw new Error('Renderer layout test bundle is missing');
const rendererTest = await output.text();
// The app interprets its renderer bundle while calling the compiled FFI unit.
const rendererSource = JSON.stringify(rendererTest);
const combined = `${native}\n${smoke}\nglobalThis.eval(${rendererSource});`;
const input = join(target.directory, 'smoke.ts');
await writeFile(input, combined);
// Compile and run the generated bindings and layout checks against native Yoga.
await run([
  target.compiler, '-typed', '-parse-flow', '-O', '-exec', input,
  `-Wc,-I${yogaRoot},-I${target.generated}`,
  `-L${target.nativeBuild}`, '-lyogacore', '-lc++',
]);
