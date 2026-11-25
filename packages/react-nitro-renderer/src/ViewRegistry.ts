import type { ComponentType, RefAttributes } from "react";
import type { ReconcilerElementType } from "./types/ReactNitroReconcilerHostConfig";
import type { ViewDefinitionMap, ViewPropsMap } from "./types/ViewPropsUpdater";

type ViewFactoryMap = {
  [Type in ReconcilerElementType]: (
    props: ViewPropsMap[Type],
  ) => ViewDefinitionMap[Type]["view"];
};

type ViewPropSetterMap = {
  [Type in ReconcilerElementType]: {
    [PropName in keyof ViewPropsMap[Type]]: (
      view: ViewDefinitionMap[Type]["view"],
      propValue: ViewPropsMap[Type][PropName],
      previousPropValue?: ViewPropsMap[Type][PropName],
    ) => void;
  };
};

const builtInTypes = new Set<ReconcilerElementType>();

export const viewRegistry: {
  factories: Partial<ViewFactoryMap>;
  builtInOverrides?: Map<
    ReconcilerElementType,
    ViewFactoryMap[ReconcilerElementType]
  >;
  propSetters: {
    [Type in ReconcilerElementType]?: Partial<ViewPropSetterMap[Type]>;
  };
} = {
  factories: {},
  propSetters: {},
};

type HostComponent<Type extends ReconcilerElementType> = ComponentType<
  ViewPropsMap[Type] & RefAttributes<ViewDefinitionMap[Type]["view"]>
>;

export function registerView<Type extends ReconcilerElementType>(
  type: Type,
  factory: ViewFactoryMap[NoInfer<Type>],
  propSetters?: Partial<ViewPropSetterMap[NoInfer<Type>]>,
): HostComponent<Type> {
  if (builtInTypes.has(type)) {
    const overrides = (viewRegistry.builtInOverrides ??= new Map());
    overrides.set(type, factory);
  } else {
    viewRegistry.factories[type] = factory;
  }
  return defineHostComponent(type, propSetters);
}

export function registerBuiltInView<Type extends ReconcilerElementType>(
  type: Type,
  propSetters: Partial<ViewPropSetterMap[NoInfer<Type>]>,
): HostComponent<Type> {
  builtInTypes.add(type);
  delete viewRegistry.factories[type];
  const overrides = viewRegistry.builtInOverrides;
  if (overrides != null) {
    overrides.delete(type);
    if (overrides.size === 0) {
      viewRegistry.builtInOverrides = undefined;
    }
  }
  return defineHostComponent(type, propSetters);
}

function defineHostComponent<Type extends ReconcilerElementType>(
  type: Type,
  propSetters?: Partial<ViewPropSetterMap[NoInfer<Type>]>,
): HostComponent<Type> {
  if (propSetters != null) {
    viewRegistry.propSetters[type] = propSetters;
  }

  // the react-reconciler actually takes a plain string for host components, so this type quirk is expected
  return type as unknown as HostComponent<Type>;
}
