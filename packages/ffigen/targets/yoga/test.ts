import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildTarget, run } from '../../src/build';
import { yogaRoot } from './ffi.config';

const configPath = join(import.meta.dir, 'ffi.config.ts');
const target = await buildTarget(configPath);
const smokePath = join(import.meta.dir, 'smoke.ts');
await run([
  process.execPath, target.tsc, '--ignoreConfig', '--noEmit', '--strict',
  '--target', 'ES2020', smokePath,
]);
await run([
  'cmake', '--build', target.hermesBuild, '--target', 'hermesvm', 'shermes_console',
  '--parallel', '8',
]);

const native = await readFile(target.nativePath, 'utf8');
const smoke = await readFile(smokePath, 'utf8');
const combined = `${native}\n${smoke}`;
const input = join(target.directory, 'smoke.ts');
await writeFile(input, combined);
await run([
  target.compiler, '-typed', '-parse-flow', '-O', '-exec', input,
  `-Wc,-I${yogaRoot},-I${target.generated}`,
  `-L${target.nativeBuild}`, '-lyogacore', '-lc++',
]);
