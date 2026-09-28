import { Fragment, memo, useCallback, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { uiManager } from "../UIManager";
import { registerView } from "../ViewRegistry";
import { flushSync } from "../renderer";
import type { CollectionView as NativeCollection, CollectionItem } from "../specs/CollectionView.nitro";
import type { View as NativeView } from "../specs/View.nitro";
import type { EdgeInsets } from "../specs/EdgeInsets";
import type { ViewProps } from "./View";
import "./View";

const zeroInsets: EdgeInsets = { top: 0, right: 0, bottom: 0, left: 0 };
export type CollectionHostProps = ViewProps & {
  items: CollectionItem[];
  itemSize: number;
  horizontal?: boolean;
  contentInset?: EdgeInsets;
  scrollIndicatorInsets?: EdgeInsets;
  showsScrollIndicator?: boolean;
  onRenderCell: NativeCollection["onRenderCell"];
};
export type CollectionCellProps = ViewProps & { nativeView: NativeView };

const CollectionHost = registerView("CollectionView", () => uiManager.createCollectionView(), {
  items(view, value) { view.items = value; },
  itemSize(view, value) { view.itemSize = value; },
  horizontal(view, value) { view.horizontal = value ?? false; },
  contentInset(view, value) { view.contentInset = value ?? zeroInsets; },
  scrollIndicatorInsets(view, value) { view.scrollIndicatorInsets = value ?? zeroInsets; },
  showsScrollIndicator(view, value) { view.showsScrollIndicator = value ?? true; },
  onRenderCell(view, value) { view.onRenderCell = value; },
}, "View");
const CollectionCell = registerView("CollectionCell", (props) => props.nativeView, {
  nativeView() {},
}, "View");

export type CollectionViewProps<T> = Omit<ViewProps, "children"> & {
  data: readonly T[];
  renderItem: (info: { item: T; index: number }) => ReactNode;
  keyExtractor: (item: T, index: number) => string;
  getItemType?: (item: T, index: number) => string;
  itemHeight: number;
  horizontal?: boolean;
  itemWidth?: number;
  contentInset?: Partial<EdgeInsets>;
  scrollIndicatorInsets?: Partial<EdgeInsets>;
  showsVerticalScrollIndicator?: boolean;
};
type CellAssignment = { index: number; width: number; height: number };
type CellSlot = {
  id: number;
  view: NativeView;
  assignment: CellAssignment;
  update?: (assignment: CellAssignment) => void;
};
type CellContentProps<T> = {
  slot: CellSlot;
  data: readonly T[];
  items: CollectionItem[];
  renderItem: CollectionViewProps<T>["renderItem"];
};

function CellContent<T>({ slot, data, items, renderItem }: CellContentProps<T>) {
  const [assignment, setAssignment] = useState(slot.assignment);
  useLayoutEffect(() => {
    slot.update = setAssignment;
    return () => { slot.update = undefined; };
  }, [slot]);
  const { index, width, height } = assignment;
  const item = data[index];
  const itemKey = items[index]?.key;
  const layout = useMemo(() => ({ width, height }), [width, height]);
  const content = useMemo(() => {
    if (itemKey == null) { return null; }
    return renderItem({ item: item as T, index });
  }, [item, index, itemKey, renderItem]);
  return (
    <CollectionCell nativeView={slot.view} layout={layout}>
      <Fragment key={itemKey}>{content}</Fragment>
    </CollectionCell>
  );
}
const MemoizedCellContent = memo(CellContent) as typeof CellContent;

/** One React tree; UIKit requests and places the bounded pool of cell roots. */
export function CollectionView<T>({
  data, renderItem, keyExtractor, getItemType, itemHeight, itemWidth,
  horizontal = false, contentInset, scrollIndicatorInsets,
  showsVerticalScrollIndicator = true, ...viewProps
}: CollectionViewProps<T>) {
  const [pool] = useState(() => new Map<number, CellSlot>());
  const [slots, setSlots] = useState<readonly CellSlot[]>([]);
  const items = useMemo(() => {
    const keys = new Set<string>();
    return data.map((item, index) => {
      const key = keyExtractor(item, index);
      if (keys.has(key)) { throw new Error(`Duplicate CollectionView key: ${key}`); }
      keys.add(key);
      const type = getItemType?.(item, index) ?? "item";
      return { key, type };
    });
  }, [data, keyExtractor, getItemType]);
  const insets = useMemo(() => ({ ...zeroInsets, ...contentInset }), [contentInset]);
  const indicators = useMemo(() => ({ ...zeroInsets, ...scrollIndicatorInsets }), [scrollIndicatorInsets]);
  const renderCell = useCallback((id: number, index: number, view: NativeView) => {
    const { width, height } = view.frame;
    const slot = pool.get(id);
    if (slot != null) {
      if (slot.view !== view) { throw new Error("A collection cell ID must keep its native view"); }
      const previous = slot.assignment;
      if (previous.index === index && previous.width === width && previous.height === height) { return; }
    }
    const assignment = { index, width, height };
    function updateSlots() {
      if (slot == null) {
        const newSlot = { id, view, assignment };
        pool.set(id, newSlot);
        setSlots(previous => [...previous, newSlot]);
        return;
      }
      if (slot.update == null) { throw new Error("Collection cell must mount synchronously before reuse"); }
      slot.assignment = assignment;
      slot.update(assignment);
    }
    flushSync(updateSlots);
  }, [pool]);
  const cellSize = horizontal ? itemWidth : itemHeight;
  if (cellSize == null || Number.isFinite(cellSize) === false || cellSize <= 0) {
    throw new Error("CollectionView requires a positive fixed item size");
  }
  const cells: ReactNode[] = [];
  for (const slot of slots) {
    cells.push(
      <MemoizedCellContent key={slot.id} slot={slot} data={data} items={items} renderItem={renderItem} />,
    );
  }
  return (
    <CollectionHost
      {...viewProps}
      items={items}
      itemSize={cellSize}
      horizontal={horizontal}
      contentInset={insets}
      scrollIndicatorInsets={indicators}
      showsScrollIndicator={showsVerticalScrollIndicator}
      onRenderCell={renderCell}
    >
      {cells}
    </CollectionHost>
  );
}
