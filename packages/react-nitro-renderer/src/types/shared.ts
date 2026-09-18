import type ReactReconciler from "react-reconciler";
import type { View } from "../specs/View.nitro";
import type { Label } from "../specs/Label.nitro";

export type ReconcilerElementType = string;

export type ReconcilerProps = Record<string, unknown>;

export type ReconcilerHostContext = Readonly<{}>

export type ReactRoot = {
  rootView: View
  clear(): void
}

export type ReactNitroReconcilerHostConfig = ReactReconciler.HostConfig<
  // type - react transforms <MyHostComp> to a "MyHostComp" string
  ReconcilerElementType,
  // props - the props that can be passed to a fiber node, at this point unknown/unspecific
  ReconcilerProps,
  // container - the renderer's root destination
  ReactRoot,
  // Instance - instances of host elements
  View,
  // TextInstance - React distinguishes text from other elements
  Label,
  // Suspense instance
  View | Label,
  // TODO: Hydratable instance
  never, // TODO: can we leverage hydration somehow (fast first app render from previous state?)
  // FormInstance
  never,
  // PublicInstance,
  View | Label,
  // TODO: HostContext - Context provided to the host components. not decided yet.
  ReconcilerHostContext,
  // ChildSet - only used in persistence/none-mutation node (e.g. fabric)
  never,
  // TODO: TimeoutHandle - used for scheduling timeouts
  ReturnType<typeof setTimeout>,
  // NoTimeout  tbh no clue what this is
  -1,
  // TransitionStatus - Seems to be only used by ReactDOM for form actions
  null
>
