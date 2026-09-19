import { join, resolve } from 'node:path';

const hermes = resolve(import.meta.dir, '../../react-nitro-hermes');
const source = join(hermes, 'hermes');
const directory = join(hermes, '.build/hermes-cmake');
const versionPath = join(source, 'npm/hermes-compiler/package.json');
const versionFile = Bun.file(versionPath);
const { version }: { version: string } = await versionFile.json();

async function run(command: string[]): Promise<void> {
  const child = Bun.spawn(command, { stdout: 'inherit', stderr: 'inherit' });
  const code = await child.exited;
  if (code !== 0) throw new Error(`${command[0]} exited with status ${code}`);
}

await run([
  'cmake', '-S', source, '-B', directory, '-G', 'Ninja',
  '-DCMAKE_BUILD_TYPE=Release', '-DHERMES_APPLE_TARGET_PLATFORM=macosx',
  '-DHERMES_ENABLE_TEST_SUITE=OFF', '-DHERMES_ENABLE_INTL=ON',
  '-DHERMES_ALLOW_BOOST_CONTEXT=0', '-DHERMES_ENABLE_DEBUGGER=OFF',
  '-DHERMES_SLOW_DEBUG=OFF', `-DHERMES_RELEASE_VERSION=${version}`,
]);
await run(['cmake', '--build', directory, '--target', 'shermes', '--parallel', '8']);
console.log(`Built Static Hermes ${version} in ${directory}`);
