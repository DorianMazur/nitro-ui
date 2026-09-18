import type { ComponentType, RefAttributes } from "react";
import { ReconcilerProps } from "./types/shared";
import { View } from "./specs/View.nitro";
import type { HybridObject } from "nitro-modules";

// Strips an object of all it's methods, only keeps properties
type PropertiesOnly<T> = {
  [K in keyof T as NonNullable<T[K]> extends (...args: any[]) => any
    ? never
    : K]: T[K];
};

type HostComponent<HybridView extends View> = ComponentType<
  // - props exposed to react should only be the hybrid object's properties
  // - omit everything from a hybrid object itself in the props
  Omit<PropertiesOnly<HybridView>, keyof HybridObject<{}>> & RefAttributes<HybridView>
>

export const viewRegistry: Record<
  string,
  (props: ReconcilerProps) => View
> = {};

export function registerView<HybridView extends View>(type: string, factory: (props: ReconcilerProps) => View): HostComponent<HybridView> {
  viewRegistry[type] = factory;

  return factory as unknown as HostComponent<HybridView>;
}