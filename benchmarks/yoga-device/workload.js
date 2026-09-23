/* The same interpreted JS loop drives compiled FFI and the real Fabric binding. */
'use strict';

const warmups = 8;
const samples = 30;
const now = bench.now;
const createFabricNode = nativeFabricUIManager.createNode;
const appendFabricChild = nativeFabricUIManager.appendChild;
const createChildSet = nativeFabricUIManager.createChildSet;
const appendChildToSet = nativeFabricUIManager.appendChildToSet;
const completeRoot = nativeFabricUIManager.completeRoot;
const defaultConfig = yoga.YGConfigGetDefault();
yoga.YGConfigSetErrata(defaultConfig, yoga.YGErrataAll);
yoga.YGConfigSetPointScaleFactor(defaultConfig, 1);

function rawAdapter(name, api) {
  return {
    name,
    create(props) {
      const node = api.newNode();
      if (props.width !== undefined) {
        api.width(node, props.width);
        api.height(node, props.height);
      }
      if (props.flexDirection !== undefined) {
        const direction = props.flexDirection === 'row' ? yoga.YGFlexDirectionRow : yoga.YGFlexDirectionColumn;
        api.direction(node, direction);
        api.align(node, yoga.YGAlignFlexStart);
        api.justify(node, yoga.YGJustifyFlexStart);
      }
      if (props.minWidth !== undefined) {
        api.minWidth(node, props.minWidth);
        api.maxWidth(node, props.maxWidth);
        api.minHeight(node, props.minHeight);
        api.maxHeight(node, props.maxHeight);
      }
      return node;
    },
    append: api.append,
    layout: api.layout,
    frames(nodes) { return bench.frames(nodes, false); },
    dispose(nodes, empty) {
      if (empty) {
        for (let i = 0; i < nodes.length; i++) api.freeTree(nodes[i]);
      } else {
        api.freeTree(nodes[0]);
      }
    },
  };
}

const ffi = rawAdapter('ffi', {
  newNode: yoga.YGNodeNew,
  freeTree: yoga.YGNodeFreeRecursive,
  append: yoga.YGNodeInsertChild,
  width: yoga.YGNodeStyleSetWidth,
  height: yoga.YGNodeStyleSetHeight,
  minWidth: yoga.YGNodeStyleSetMinWidth,
  maxWidth: yoga.YGNodeStyleSetMaxWidth,
  minHeight: yoga.YGNodeStyleSetMinHeight,
  maxHeight: yoga.YGNodeStyleSetMaxHeight,
  direction: yoga.YGNodeStyleSetFlexDirection,
  align: yoga.YGNodeStyleSetAlignItems,
  justify: yoga.YGNodeStyleSetJustifyContent,
  layout(node) { yoga.YGNodeCalculateLayout(node, 320, 640, yoga.YGDirectionLTR); },
});
const jsi = rawAdapter('jsi_yoga', yogaJSI);
const fabric = {
  name: 'fabric_layout',
  create(props, tag, handle) { return createFabricNode(tag, 'RCTView', 1, props, handle); },
  append(parent, child) { appendFabricChild(parent, child); },
  layout: bench.layoutFabric,
  frames(nodes) { return bench.frames(nodes, true); },
  dispose() {},
};
const fabricCommit = {
  ...fabric,
  name: 'fabric_commit',
  layout(node) {
    const set = createChildSet();
    appendChildToSet(set, node);
    completeRoot(1, set);
  },
  dispose() { bench.removeSurface(); },
};

function fixture(count, shape, style) {
  const props = new Array(count);
  const children = new Array(count);
  for (let i = 0; i < count; i++) children[i] = [];
  for (let i = 0; i < count; i++) {
    if (style === 'empty') {
      props[i] = {};
    } else {
      props[i] = { width: 12 + i % 7, height: 10 + i % 5 };
      if (style === 'flex') {
        props[i].flexDirection = i % 2 === 0 ? 'row' : 'column';
        props[i].alignItems = 'flex-start';
        props[i].justifyContent = 'flex-start';
      }
      if (i > 0) {
        const parent = shape === 'wide' ? 0 : Math.floor((i - 1) / 4);
        children[parent].push(i);
      }
    }
  }
  if (style !== 'empty') {
    props[0].width = 320;
    props[0].height = 640;
    props[0].minWidth = 320;
    props[0].maxWidth = 320;
    props[0].minHeight = 640;
    props[0].maxHeight = 640;
  }
  return { count, shape, style, props, children, reference: null };
}

const cases = [];
for (const count of [100, 1000, 5000]) {
  cases.push(fixture(count, 'detached', 'empty'));
  for (const shape of ['wide', 'balanced']) {
    for (const style of ['size', 'flex']) cases.push(fixture(count, shape, style));
  }
}
const results = [];
const profiles = [];
let caseIndex = 0;
let round = 0;
let pathIndex = 0;
let profileRound = false;
let validationCount = 0;

function validate(test, nodes, adapter) {
  const distinct = new Set(nodes);
  if (distinct.size !== test.count) throw new Error('Node creation returned duplicate handles');
  if (test.style === 'empty') return;
  const frames = adapter.frames(nodes);
  if (frames.length !== test.count * 4) throw new Error('Incorrect frame count');
  if (frames[0] !== 0 || frames[1] !== 0 || frames[2] !== 320 || frames[3] !== 640) {
    throw new Error(`Unexpected root frame: ${frames.slice(0, 4)}`);
  }
  if (test.reference === null) {
    test.reference = frames;
  } else {
    for (let i = 0; i < frames.length; i++) {
      const difference = Math.abs(frames[i] - test.reference[i]);
      if (Number.isFinite(frames[i]) && difference < 0.00001) continue;
      throw new Error(`Frame mismatch ${adapter.name} ${test.shape}/${test.style}/${test.count} at ${i}: ${frames[i]} vs ${test.reference[i]}`);
    }
  }
  validationCount++;
}

function runSample(test, adapter, measured, profile) {
  const empty = test.style === 'empty';
  const nodes = new Array(test.count);
  const handles = new Array(test.count);
  for (let i = 0; i < test.count; i++) handles[i] = {};
  if (adapter === fabricCommit) bench.startSurface();
  bench.collect();
  const thermalBefore = bench.thermal();
  bench.traceLayout(profile);

  const start = now();
  for (let i = 0; i < test.count; i++) {
    nodes[i] = adapter.create(test.props[i], i + 2, handles[i]);
  }
  const created = now();
  if (empty === false) {
    // Assemble children before attaching their parent, in the original sibling order.
    for (let parent = test.count - 1; parent >= 0; parent--) {
      const children = test.children[parent];
      for (let index = 0; index < children.length; index++) {
        const child = children[index];
        adapter.append(nodes[parent], nodes[child], index);
      }
    }
  }
  const attached = now();
  if (empty === false) adapter.layout(nodes[0]);
  const finished = now();

  const trace = bench.layoutTrace();
  bench.traceLayout(false);
  const thermalAfter = bench.thermal();
  validate(test, nodes, adapter);
  const result = {
    count: test.count, shape: test.shape, style: test.style, path: adapter.name,
    round, createMs: created - start, attachMs: attached - created,
    layoutOrCommitMs: finished - attached, totalMs: finished - start,
    thermalBefore, thermalAfter,
  };
  if (profile) profiles.push({ ...result, ...trace });
  else if (measured) results.push(result);

  const cleanupStart = now();
  adapter.dispose(nodes, empty);
  for (let i = 0; i < nodes.length; i++) {
    nodes[i] = null;
    handles[i] = null;
  }
  bench.collect();
  const cleanupEnd = now();
  result.cleanupAndForcedGcMs = cleanupEnd - cleanupStart;
}

globalThis.runNext = function () {
  if (caseIndex === cases.length) return true;
  const test = cases[caseIndex];
  const adapters = test.style === 'empty' ? [ffi, jsi, fabric] : [ffi, jsi, fabric, fabricCommit];
  const rotated = (pathIndex + round) % adapters.length;
  const adapter = adapters[rotated];
  runSample(test, adapter, round >= warmups, profileRound);
  pathIndex++;
  if (pathIndex === adapters.length) {
    pathIndex = 0;
    round++;
    if (profileRound) {
      const message = `Finished ${test.count} ${test.shape} ${test.style}`;
      bench.log(message);
      caseIndex++;
      round = 0;
      profileRound = false;
    } else if (round === warmups + samples) {
      profileRound = true;
    }
  }
  return caseIndex === cases.length;
};

globalThis.readResults = function () {
  return JSON.stringify({
    schema: 1,
    reactNative: '0.87.1', hermes: '250829098.0.17',
    engine: 'One shipping Hermes runtime; shared shipping RN Yoga binary',
    ffi: 'JF generator, recompiled with matching Hermes compiler',
    warmups, samples, validationCount, lowPowerMode: bench.lowPowerMode,
    scope: 'JS bindings through tree construction and layout / real Fabric completeRoot commit. No React reconciliation, mounting diff, or UIKit views.',
    results, profiles,
  });
};
