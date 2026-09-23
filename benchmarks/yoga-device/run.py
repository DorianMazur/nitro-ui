#!/usr/bin/env python3
"""Build and run the physical-iPhone benchmark; never runs workloads on macOS."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import selectors
import subprocess
import time
import urllib.request

ROOT = Path(__file__).resolve().parent
BUILD = ROOT / '.build'
DEPS = BUILD / 'deps'
BUNDLE = 'com.margelo.YogaPathBenchmark'
MAVEN = 'https://repo1.maven.org/maven2/com/facebook'
RN = '0.87.1'
HERMES = '250829098.0.17'
HERMES_COMMIT = '3477757eb2475555cf8d8df24bfb1deb0613880d'
ARTIFACTS = {
    'react-native': (
        f'https://registry.npmjs.org/react-native/-/react-native-{RN}.tgz',
        'f686b91e4c59ba8010be1b4abfde0adc24f7f5aea95a6a28cf4d4ad2cc494bd8',
        True,
    ),
    'rncore': (
        f'{MAVEN}/react/react-native-artifacts/{RN}/react-native-artifacts-{RN}-reactnative-core-release.tar.gz',
        '56c4a9a53a698a9c055262589015963ea521123bee41a4891b9914accd3f308b',
        False,
    ),
    'rndeps': (
        f'{MAVEN}/react/react-native-artifacts/{RN}/react-native-artifacts-{RN}-reactnative-dependencies-release.tar.gz',
        'd5f4e5476c69bcbbd9ccf09166a047f798507fe957645fdfcaa81c804927406e',
        False,
    ),
    'hermes': (
        f'{MAVEN}/hermes/hermes-ios/{HERMES}/hermes-ios-{HERMES}-hermes-ios-release.tar.gz',
        '2967ee51b41bd433b3027dda875e96194354e2b4d715f9f186fd0c04ccef309d',
        False,
    ),
    'hermes-source': (
        f'https://codeload.github.com/facebook/hermes/tar.gz/{HERMES_COMMIT}',
        '6fdf2874c8a2d1c814fb59a88e00c87251bb970cd9d140f470ec7eac7d0e9a75',
        True,
    ),
}


def command(args, log=None, env=None):
    args = [str(value) for value in args]
    if log is None:
        subprocess.run(args, check=True, cwd=ROOT, env=env)
        return
    with log.open('w') as output:
        result = subprocess.run(args, cwd=ROOT, stdout=output, stderr=subprocess.STDOUT, env=env)
    if result.returncode != 0:
        raise RuntimeError(f'Command failed ({result.returncode}); inspect {log}')


def prepare():
    DEPS.mkdir(parents=True, exist_ok=True)
    for name, (url, expected_hash, strip) in ARTIFACTS.items():
        archive = DEPS / f'{name}.tgz'
        if archive.exists() is False:
            print(f'Downloading {name}', flush=True)
            urllib.request.urlretrieve(url, archive)
        contents = archive.read_bytes()
        digest = hashlib.sha256(contents)
        actual_hash = digest.hexdigest()
        if actual_hash != expected_hash:
            raise RuntimeError(f'Checksum mismatch: {archive}')
        destination = DEPS / name
        if destination.exists() is False:
            destination.mkdir()
            args = ['tar', '-xzf', archive, '-C', destination]
            if strip:
                args.append('--strip-components=1')
            command(args)

    compiler = BUILD / 'compiler'
    print('Building the matching FFI compiler (host tool only)', flush=True)
    command([
        'cmake', '-S', DEPS / 'hermes-source', '-B', compiler, '-G', 'Ninja',
        '-DCMAKE_BUILD_TYPE=Release', '-DHERMES_APPLE_TARGET_PLATFORM=macosx',
        '-DHERMES_ENABLE_TEST_SUITE=OFF', '-DHERMES_ENABLE_INTL=ON',
        '-DHERMES_ALLOW_BOOST_CONTEXT=0', '-DHERMES_ENABLE_DEBUGGER=OFF',
        '-DHERMES_SLOW_DEBUG=OFF', f'-DHERMES_RELEASE_VERSION={HERMES}',
    ], BUILD / 'compiler-configure.log')
    command(['cmake', '--build', compiler, '--target', 'shermes', '--parallel', '8'],
            BUILD / 'compiler-build.log')
    command(['bun', ROOT / 'generate-ffi.ts'], BUILD / 'generate-ffi.log')


def build(device, team):
    environment = os.environ.copy()
    environment['DEVELOPMENT_TEAM'] = team
    command(['ruby', ROOT / 'generate-project.rb'], env=environment)
    print('Building the Release iPhone app', flush=True)
    command([
        'xcodebuild', '-project', BUILD / 'YogaBenchmark.xcodeproj',
        '-scheme', 'YogaBenchmark', '-configuration', 'Release',
        '-destination', f'id={device}', '-derivedDataPath', BUILD / 'DerivedData',
        'build',
    ], BUILD / 'xcodebuild.log')


def run_device(device, destination):
    console = destination.with_suffix('.log')
    args = ['xcrun', 'devicectl', 'device', 'process', 'launch', '--device', device,
            '--terminate-existing', '--console', BUNDLE]
    process = subprocess.Popen(args, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    selector = selectors.DefaultSelector()
    selector.register(process.stdout, selectors.EVENT_READ)
    deadline = time.monotonic() + 300
    pending = b''
    completed = False
    try:
        with console.open('wb') as output:
            while time.monotonic() < deadline:
                events = selector.select(timeout=5)
                if events:
                    chunk = os.read(process.stdout.fileno(), 65536)
                    if chunk == b'':
                        break
                    output.write(chunk)
                    output.flush()
                    pending += chunk
                    lines = pending.split(b'\n')
                    pending = lines.pop()
                    for raw in lines:
                        line = raw.decode(errors='replace')
                        if 'YOGA_BENCH' in line:
                            print(line, flush=True)
                        if 'YOGA_BENCH_ERROR' in line:
                            raise RuntimeError(f'Benchmark failed: {line}')
                        if 'YOGA_BENCH_DONE' in line:
                            completed = True
                    if completed:
                        break
                if process.poll() is not None:
                    break
        if completed is False:
            raise RuntimeError(f'No completion marker; inspect {console}')
    finally:
        selector.close()
        process.terminate()
        process.wait(timeout=10)
    command([
        'xcrun', 'devicectl', 'device', 'copy', 'from', '--device', device,
        '--domain-type', 'appDataContainer', '--domain-identifier', BUNDLE,
        '--source', 'Documents/results.json', '--destination', destination,
    ], BUILD / 'copy-results.log')
    with destination.open() as source:
        result = json.load(source)
    if len(result['results']) != 1710 or result['validationCount'] != 1872:
        raise RuntimeError('Unexpected sample or validation count')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--device', required=True, help='Physical iPhone UDID')
    parser.add_argument('--team', required=True, help='Signing team with an installed development profile')
    parser.add_argument('--skip-build', action='store_true')
    parser.add_argument('--runs', type=int, default=3)
    parser.add_argument('--output', type=Path, default=ROOT / 'results')
    args = parser.parse_args()
    BUILD.mkdir(exist_ok=True)
    args.output.mkdir(parents=True, exist_ok=True)
    metadata = BUILD / 'device.json'
    command(['xcrun', 'devicectl', 'device', 'info', 'details', '--device', args.device,
             '--json-output', metadata], BUILD / 'device-info.log')
    with metadata.open() as source:
        device = json.load(source)
    hardware = device['result']['hardwareProperties']
    if hardware['reality'] != 'physical':
        raise RuntimeError('This benchmark requires a physical iPhone')
    if args.skip_build is False:
        prepare()
        build(args.device, args.team)
    app = BUILD / 'DerivedData/Build/Products/Release-iphoneos/YogaBenchmark.app'
    command(['xcrun', 'devicectl', 'device', 'install', 'app', '--device', args.device, app],
            BUILD / 'install.log')
    for run in range(1, args.runs + 1):
        print(f'Physical iPhone run {run}/{args.runs}', flush=True)
        destination = args.output / f'run-{run}.json'
        run_device(args.device, destination)
    command(['python3', ROOT / 'summarize.py', args.output])


if __name__ == '__main__':
    main()
