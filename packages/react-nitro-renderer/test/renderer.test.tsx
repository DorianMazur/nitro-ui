import { beforeEach, expect, mock, test } from "bun:test";
import { createContext, useContext, useState } from "react";

let nextNode = 1;
const nodes = new Map<number, { children: number[]; style: Record<string, unknown> }>();
const created: FakeView[] = [];
class FakeView {
  yogaNodePtr = nextNode++;
  frame = { x: 0, y: 0, width: 320, height: 60 };
  children: FakeView[] = [];
  text?: string;
  backgroundColor = 0;
  borderWidth = 0;
  onRenderCell?: (id: number, index: number, view: FakeView) => void;
  constructor(readonly kind: string) {
    nodes.set(this.yogaNodePtr, { children: [], style: {} });
    created.push(this);
  }
  appendChild(child: FakeView) {
    this.removeChild(child);
    this.children.push(child);
  }
  insertBefore(child: FakeView, before: FakeView) {
    this.removeChild(child);
    const index = this.children.indexOf(before);
    this.children.splice(index, 0, child);
  }
  removeChild(child: FakeView) {
    this.children = this.children.filter(value => value !== child);
  }
  setBackgroundColor(value: number) { this.backgroundColor = value; }
}
const yogaImpl = {
  YGNodeGetChildCount(node: number) { return nodes.get(node)!.children.length; },
  YGNodeGetChild(node: number, index: number) { return nodes.get(node)!.children[index]; },
  YGNodeInsertChild(node: number, child: number, index: number) {
    const children = nodes.get(node)!.children;
    if (children.includes(child)) { throw new Error("Yoga child already has an owner"); }
    children.splice(index, 0, child);
  },
  YGNodeRemoveChild(node: number, child: number) {
    const parent = nodes.get(node)!;
    parent.children = parent.children.filter(value => value !== child);
  },
  YGNodeGetHasNewLayout() { return true; },
  YGNodeIsDirty() { return true; },
  YGNodeSetHasNewLayout() {},
  YGNodeCalculateLayout() {},
  YGNodeLayoutGetWidth() { return 320; },
  YGNodeLayoutGetHeight() { return 60; },
  YGNodeLayoutGetLeft() { return 0; },
  YGNodeLayoutGetTop() { return 0; },
};
globalThis.yoga = new Proxy(yogaImpl, {
  get(target, property: string) {
    if (property in target) { return target[property as keyof typeof target]; }
    if (property.startsWith("YGNodeStyleSet")) {
      return (node: number, ...values: unknown[]) => { nodes.get(node)!.style[property] = values; };
    }
    return property;
  },
}) as never;
mock.module("../src/UIManager", () => ({
  uiManager: {
    createView: () => new FakeView("view"),
    createLabel: () => new FakeView("text"),
    createCollectionView: () => new FakeView("collection"),
  },
}));
const { renderer } = await import("../src/renderer");
const { View } = await import("../src/components/View");
const { Text } = await import("../src/components/Text");
const { CollectionView } = await import("../src/components/CollectionView");

function mount() {
  const root = new FakeView("root");
  const container = { rootView: root, clear() { root.children = []; } };
  const fail = (error: unknown) => { throw error; };
  const fiber = renderer.createContainer(container as never, 1, null, false, false, "test", fail, fail, fail, () => {});
  return {
    root,
    render(content: React.ReactNode) {
      renderer.updateContainerSync(content, fiber, null, null);
      renderer.flushSyncWork();
    },
  };
}
function texts(view: FakeView): string[] {
  const result: string[] = [];
  if (view.text != null) { result.push(view.text); }
  for (const child of view.children) {
    const children = texts(child);
    result.push(...children);
  }
  return result;
}

beforeEach(() => { created.length = 0; });

test("keyed inserts, moves and removals keep native and Yoga children in JSX order", () => {
  const app = mount();
  function row(keys: string[]) {
    const children = keys.map(key => <Text key={key}>{key}</Text>);
    return <View>{children}</View>;
  }
  for (const keys of [["a", "c"], ["a", "b", "c"], ["c", "a", "b"], ["b"]]) {
    const content = row(keys);
    app.render(content);
    const parent = app.root.children[0];
    const nativeOrder = texts(parent);
    expect(nativeOrder).toEqual(keys);
    const childNodes = parent.children.map(child => child.yogaNodePtr);
    const yogaChildren = nodes.get(parent.yogaNodePtr)!.children;
    expect(yogaChildren).toEqual(childNodes);
  }
  app.render(null);
});

test("removing style and layout props resets recycled host views", () => {
  const app = mount();
  app.render(<View layout={{ padding: 16, position: "absolute", left: 8 }} style={{ backgroundColor: 0xff0000ff, borderRadius: 20 }} />);
  const view = app.root.children[0];
  app.render(<View />);
  expect(view.backgroundColor).toBe(0);
  const style = nodes.get(view.yogaNodePtr)!.style;
  expect(style.YGNodeStyleSetPadding).toEqual(["YGEdgeAll", 0]);
  expect(style.YGNodeStyleSetPositionType).toEqual(["YGPositionTypeRelative"]);
  app.render(null);
});

test("border updates and removal keep UIKit and Yoga in sync", () => {
  const app = mount();
  app.render(<View style={{ borderWidth: 2 }}><View layout={{ width: 23, height: 23 }} /></View>);
  const view = app.root.children[0];
  const style = nodes.get(view.yogaNodePtr)!.style;
  expect(view.borderWidth).toBe(2);
  expect(style.YGNodeStyleSetBorder).toEqual(["YGEdgeAll", 2]);

  app.render(<View style={{ borderWidth: 4 }}><View layout={{ width: 23, height: 23 }} /></View>);
  expect(app.root.children[0]).toBe(view);
  expect(view.borderWidth).toBe(4);
  expect(style.YGNodeStyleSetBorder).toEqual(["YGEdgeAll", 4]);

  app.render(<View style={{ backgroundColor: 0xff0000ff }} />);
  expect(view.borderWidth).toBe(0);
  expect(style.YGNodeStyleSetBorder).toEqual(["YGEdgeAll", 0]);

  app.render(<View style={{ borderWidth: 2 }} />);
  app.render(<View />);
  expect(view.borderWidth).toBe(0);
  expect(style.YGNodeStyleSetBorder).toEqual(["YGEdgeAll", 0]);
  app.render(null);
});

test("UICollectionView requests synchronously populate a bounded pool in the app context", () => {
  const app = mount();
  const Context = createContext("missing");
  const data = Array.from({ length: 500 }, (_, index) => ({ id: `item-${index}` }));
  const key = (item: { id: string }) => item.id;
  const rendered: string[] = [];
  function Row({ item }: { item: { id: string } }) {
    rendered.push(item.id);
    const theme = useContext(Context);
    const [initialID] = useState(item.id);
    return <Text>{`${theme}:${item.id}:${initialID}`}</Text>;
  }
  function renderItem({ item }: { item: { id: string } }) { return <Row item={item} />; }
  function content(theme: string) {
    return <Context value={theme}><CollectionView data={data} itemHeight={60} renderItem={renderItem} keyExtractor={key} /></Context>;
  }
  const initial = content("dark");
  app.render(initial);
  const collection = created.find(view => view.kind === "collection")!;
  const initialLabels = created.filter(view => view.kind === "text");
  expect(initialLabels).toHaveLength(0);
  const cells = Array.from({ length: 8 }, () => new FakeView("cell"));
  for (let index = 0; index < cells.length; index++) {
    rendered.length = 0;
    collection.onRenderCell!(index, index, cells[index]);
    expect(rendered).toEqual([`item-${index}`]);
    const output = texts(cells[index]);
    expect(output).toEqual([`dark:item-${index}:item-${index}`]);
  }
  for (let index = 0; index < cells.length; index++) {
    rendered.length = 0;
    collection.onRenderCell!(index, index + 400, cells[index]);
    expect(rendered).toEqual([`item-${index + 400}`]);
    const output = texts(cells[index]);
    expect(output).toEqual([`dark:item-${index + 400}:item-${index + 400}`]);
  }
  expect(collection.children).toHaveLength(8);
  const collectionYogaChildren = nodes.get(collection.yogaNodePtr)!.children;
  expect(collectionYogaChildren).toHaveLength(0);
  rendered.length = 0;
  const previousCreated = created.length;
  collection.onRenderCell!(0, 400, cells[0]);
  expect(rendered).toEqual([]);
  expect(created.length).toBe(previousCreated);

  cells[0].frame = { x: 0, y: 0, width: 400, height: 70 };
  collection.onRenderCell!(0, 400, cells[0]);
  expect(rendered).toEqual([]);
  const resizedStyle = nodes.get(cells[0].yogaNodePtr)!.style;
  expect(resizedStyle.YGNodeStyleSetWidth).toEqual([400]);
  expect(resizedStyle.YGNodeStyleSetHeight).toEqual([70]);

  const updated = content("light");
  app.render(updated);
  expect(rendered).toHaveLength(8);
  const updatedCellText = texts(cells[0]);
  expect(updatedCellText).toEqual(["light:item-400:item-400"]);
  app.render(null);
  renderer.flushPassiveEffects();
  expect(collection.onRenderCell).toBeUndefined();
});

test("cell-local state and changed data remain live after isolated reuse", () => {
  const app = mount();
  let data = [{ id: "a", title: "A" }, { id: "b", title: "B" }, { id: "c", title: "C" }];
  type Item = typeof data[number];
  const key = (item: Item) => item.id;
  const updates = new Map<string, (value: number) => void>();
  const rendered: string[] = [];
  function Row({ item }: { item: Item }) {
    const [count, setCount] = useState(0);
    updates.set(item.id, setCount);
    rendered.push(item.id);
    return <Text>{`${item.title}:${count}`}</Text>;
  }
  function renderItem({ item }: { item: Item }) { return <Row item={item} />; }
  function content() {
    return <CollectionView data={data} itemHeight={60} renderItem={renderItem} keyExtractor={key} />;
  }
  const initial = content();
  app.render(initial);
  const collection = created.find(view => view.kind === "collection")!;
  const first = new FakeView("cell");
  const second = new FakeView("cell");
  collection.onRenderCell!(0, 0, first);
  collection.onRenderCell!(1, 1, second);
  rendered.length = 0;
  const updateFirst = updates.get("a")!;
  renderer.flushSyncFromReconciler(() => { updateFirst(7); });
  expect(rendered).toEqual(["a"]);
  const statefulText = texts(first);
  expect(statefulText).toEqual(["A:7"]);

  data = [{ id: "a", title: "Updated A" }, data[1], data[2]];
  rendered.length = 0;
  const updated = content();
  app.render(updated);
  expect(rendered).toEqual(["a"]);
  const updatedText = texts(first);
  expect(updatedText).toEqual(["Updated A:7"]);

  rendered.length = 0;
  collection.onRenderCell!(0, 2, first);
  expect(rendered).toEqual(["c"]);
  const reusedText = texts(first);
  expect(reusedText).toEqual(["C:0"]);

  data = [];
  const empty = content();
  app.render(empty);
  const emptyFirst = texts(first);
  const emptySecond = texts(second);
  expect(emptyFirst).toEqual([]);
  expect(emptySecond).toEqual([]);
  app.render(null);
});
