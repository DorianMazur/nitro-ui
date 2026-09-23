#!/usr/bin/env python3
"""Summarize raw device measurements without discarding slow samples."""

import collections
import json
from pathlib import Path
import statistics
import sys


def percentile(values, fraction):
    ordered = sorted(values)
    position = (len(ordered) - 1) * fraction
    lower = int(position)
    upper = min(lower + 1, len(ordered) - 1)
    remainder = position - lower
    return ordered[lower] * (1 - remainder) + ordered[upper] * remainder


def main():
    directory = Path(sys.argv[1])
    paths = sorted(directory.glob('run-*.json'))
    if paths == []:
        raise RuntimeError('No raw device results found')
    groups = collections.defaultdict(list)
    profiles = collections.defaultdict(list)
    thermal = collections.Counter()
    validations = 0
    low_power = False
    for path in paths:
        with path.open() as source:
            data = json.load(source)
        validations += data['validationCount']
        low_power = low_power or data['lowPowerMode']
        for row in data['results']:
            key = (row['count'], row['shape'], row['style'], row['path'])
            groups[key].append(row)
            thermal[row['thermalBefore']] += 1
            thermal[row['thermalAfter']] += 1
        for row in data['profiles']:
            key = (row['count'], row['shape'], row['style'], row['path'])
            profiles[key].append(row)

    summary = []
    for key, rows in sorted(groups.items()):
        result = dict(zip(['count', 'shape', 'style', 'path'], key))
        result['samples'] = len(rows)
        for metric in ['createMs', 'attachMs', 'layoutOrCommitMs', 'totalMs', 'cleanupAndForcedGcMs']:
            values = [row[metric] for row in rows]
            result[metric] = {
                'median': statistics.median(values),
                'p95': percentile(values, .95),
                'min': min(values),
                'max': max(values),
            }
        summary.append(result)
    encoded = json.dumps(summary, indent=2)
    (directory / 'summary.json').write_text(encoded + '\n')

    def median(count, shape, style, path, metric='totalMs'):
        rows = groups[(count, shape, style, path)]
        values = [row[metric] for row in rows]
        return statistics.median(values)

    lines = [
        '# Yoga access paths on a physical iPhone', '',
        'React Native 0.87.1 Release binaries, Hermes 250829098.0.17, one runtime and one Yoga binary. '
        'JF’s existing FFI generator is recompiled with the matching Hermes compiler. '
        'The JS workload is interpreted in all paths; only the FFI wrappers are compiled.', '',
        f'{len(paths)} independent app launches; 8 warmups and 30 measured samples per case/path/launch. '
        f'{validations:,} complete frame comparisons passed. No outliers removed.', '',
        f'Thermal states before/after samples: `{dict(thermal)}` (0 = nominal). Low Power Mode: `{low_power}`.', '',
        'The total includes JS calls, native node/props construction, attaching children, and layout. '
        'The Fabric commit path additionally uses the real `nativeFabricUIManager.completeRoot` binding, '
        'including root cloning, reconciliation, layout, revision publication and mounting-coordinator handoff. '
        'It ends before mounting diff generation and UIKit mounting. React reconciliation and surface startup '
        'are outside the measurement. A fresh empty surface is prepared before each Fabric commit sample.', '',
        '## Total, including Fabric commit', '',
        'Median milliseconds. This is measured with one outer timer, not a sum of phase medians.', '',
        '| Nodes | Shape | Props | FFI | Direct Yoga JSI | Fabric + layout | Fabric + commit | Fabric commit / FFI |',
        '|---:|---|---|---:|---:|---:|---:|---:|',
    ]
    for count in [100, 1000, 5000]:
        for shape in ['wide', 'balanced']:
            for style in ['size', 'flex']:
                ffi = median(count, shape, style, 'ffi')
                jsi = median(count, shape, style, 'jsi_yoga')
                layout = median(count, shape, style, 'fabric_layout')
                commit = median(count, shape, style, 'fabric_commit')
                lines.append(f'| {count} | {shape} | {style} | {ffi:.4f} | {jsi:.4f} | {layout:.4f} | {commit:.4f} | {commit / ffi:.2f}× |')
    lines += [
        '', '## Empty-node creation', '',
        'Median microseconds per node; no styles, attachment or layout.', '',
        '| Nodes | FFI | Direct Yoga JSI | Fabric | Fabric / FFI |',
        '|---:|---:|---:|---:|---:|',
    ]
    for count in [100, 1000, 5000]:
        values = []
        for path in ['ffi', 'jsi_yoga', 'fabric_layout']:
            value = median(count, 'detached', 'empty', path, 'createMs')
            values.append(value * 1000 / count)
        ffi, jsi, fabric = values
        lines.append(f'| {count} | {ffi:.3f} | {jsi:.3f} | {fabric:.3f} | {fabric / ffi:.2f}× |')
    lines += [
        '', '## Phase breakdown: 1,000 nodes, balanced flex tree', '',
        'All values in milliseconds. Layout is nested inside Fabric commit; do not add it again.', '',
        '| Path | Create + props | Attach | Layout or commit | Total median | Total p95 |',
        '|---|---:|---:|---:|---:|---:|',
    ]
    for path in ['ffi', 'jsi_yoga', 'fabric_layout', 'fabric_commit']:
        metrics = []
        for metric in ['createMs', 'attachMs', 'layoutOrCommitMs', 'totalMs']:
            metrics.append(median(1000, 'balanced', 'flex', path, metric))
        total_samples = [row['totalMs'] for row in groups[(1000, 'balanced', 'flex', path)]]
        p95 = percentile(total_samples, .95)
        lines.append(f'| {path} | {metrics[0]:.4f} | {metrics[1]:.4f} | {metrics[2]:.4f} | {metrics[3]:.4f} | {p95:.4f} |')
    lines += [
        '', '## Separate Yoga diagnostic pass: 1,000 nodes, balanced flex tree', '',
        'Yoga’s LayoutPassStart/End events measure the inner Yoga pass. Event subscription also '
        'adds per-node callback overhead, so these diagnostic samples are excluded from every headline timing. '
        'The diagnostic total and its inner Yoga duration come from the same sample.', '',
        '| Path | Diagnostic total ms | Inner Yoga ms | Yoga layouts | Yoga measures | Cached layouts |',
        '|---|---:|---:|---:|---:|---:|',
    ]
    for path in ['ffi', 'jsi_yoga', 'fabric_layout', 'fabric_commit']:
        rows = profiles[(1000, 'balanced', 'flex', path)]
        values = []
        for metric in ['totalMs', 'yogaMs', 'layouts', 'measures', 'cachedLayouts']:
            measurements = [row[metric] for row in rows]
            values.append(statistics.median(measurements))
        lines.append(f'| {path} | {values[0]:.4f} | {values[1]:.4f} | {values[2]:g} | {values[3]:g} | {values[4]:g} |')
    lines += [
        '', '## Interpretation and limits', '',
        '- This measures the FFI approach under the same engine as Fabric, not the complete current JF app or its pinned Hermes build.',
        '- Direct Yoga JSI is a diagnostic binding, not an alternative implementation of Fabric. It uses the same opaque-pointer representation and Yoga calls as FFI.',
        '- Fabric retains real component descriptors, prop parsing, families, event emitters, JS instance handles, shadow nodes and ownership. The gap cannot be called shadow-node allocation cost alone.',
        '- Props, child indices, JS handle objects and output arrays are prepared outside timing. Both paths receive equivalent native layout inputs; React style flattening is excluded.',
        '- Fresh trees are used for every sample. Root constraints are 320 × 640, LTR, point scale 1 and matching Yoga errata. Frames and handle uniqueness are checked outside timing.',
        '- Paths rotate within each round. Setup, correctness checks, freeing and explicit GC run outside the total. GC may still occur during timed allocation; this is not an amortized lifecycle/GC benchmark.',
        '- The empty surface is initialized outside timing. No Scheduler delegate, platform view allocation, mount diff, UIKit mounting or frame presentation is included. The Fabric commit implementation itself is the shipping binary.',
        '- These are initial-tree measurements. Updates, shadow-tree cloning across updates, text measurement and full React rendering need separate workloads.',
        '', 'Raw measurements are in `run-*.json`; per-case distributions are in `summary.json`.', '',
    ]
    report = '\n'.join(lines)
    (directory / 'report.md').write_text(report)
    print(report)


if __name__ == '__main__':
    main()
