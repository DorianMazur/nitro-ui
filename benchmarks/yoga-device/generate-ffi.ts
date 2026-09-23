import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateBindings } from '../../packages/ffigen/src/generate';
import yogaConfig from '../../packages/ffigen/targets/yoga/ffi.config';

const directory = import.meta.dir;
const yogaRoot = resolve(directory, '.build/deps/react-native/ReactCommon/yoga');
const output = resolve(directory, '.build/generated');
const config = {
  ...yogaConfig,
  clangArgs: ['-I', yogaRoot],
  outDir: '.build/generated',
  functions: [
    ...yogaConfig.functions,
    'YGConfigGetDefault',
    'YGConfigSetErrata',
    'YGConfigSetPointScaleFactor',
    'YGNodeStyleSetMinWidth',
    'YGNodeStyleSetMaxWidth',
    'YGNodeStyleSetMinHeight',
    'YGNodeStyleSetMaxHeight',
  ],
};
const files = await generateBindings(config, directory);
await mkdir(output, { recursive: true });
const entries = Object.entries(files);
for (const [name, contents] of entries) {
  const path = resolve(output, name);
  await writeFile(path, contents);
}
const compiler = resolve(directory, '.build/compiler/bin/shermes');
const command = [
  compiler, '-typed', '-parse-flow', '-O', '-g0', '-emit-c',
  '-exported-unit=yoga', '-o', '.build/generated/yoga.c',
  '.build/generated/native.ts',
];
const child = Bun.spawn(command, { cwd: directory, stdout: 'inherit', stderr: 'inherit' });
const code = await child.exited;
if (code !== 0) throw new Error(`FFI compiler exited with ${code}`);
