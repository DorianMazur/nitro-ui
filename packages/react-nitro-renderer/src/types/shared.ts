import ReactReconciler from "react-reconciler";
import { RootElement } from "../specs/RootElement.nitro";
import { HostComponentInstance } from "../specs/HostComponentInstance.nitro";
import { TextComponentInstance } from "../specs/TextComponentInstance.nitro";
import { AnyMap } from "nitro-modules";

export type ReconcilerElementType = string;

export type ReconcilerProps = AnyMap

export type ReconcilerHostContext = Readonly<{}>

export type ReactNitroReconcilerHostConfig = ReactReconciler.HostConfig<
  // type - react transforms <MyHostComp> to a "MyHostComp" string
  ReconcilerElementType,
  // props - the props that can be passed to a fiber node, at this point unknown/unspecific
  ReconcilerProps,
  // container - the renderer's root destination
  RootElement,
  // Instance - instances of host elements
  HostComponentInstance,
  // TextInstance - React distinguishes text from other elements
  TextComponentInstance,
  // Suspense instance
  HostComponentInstance | TextComponentInstance,
  // TODO: Hydratable instance
  never, // TODO: can we leverage hydration somehow (fast first app render from previous state?)
  // FormInstance
  never,
  // PublicInstance,
  HostComponentInstance | TextComponentInstance,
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