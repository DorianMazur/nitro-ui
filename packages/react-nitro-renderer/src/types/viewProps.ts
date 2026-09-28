import type { View as NativeView } from "../specs/View.nitro";
import type { Label } from "../specs/Label.nitro";
import type { ViewProps } from "../components/View";
import type { TextProps } from "../components/Text";

import type { Image } from '../specs/Image.nitro';
import type { LinearGradient } from '../specs/LinearGradient.nitro';
import type { MaskedView } from '../specs/MaskedView.nitro';
import type { CollectionView } from '../specs/CollectionView.nitro';
import type { ImageProps } from '../components/Image';
import type { LinearGradientProps } from '../components/LinearGradient';
import type { CollectionHostProps, CollectionCellProps } from '../components/CollectionView';

/** Each host name determines its native view and _public_ props. */
export interface ViewDefinitionMap {
  View: { view: NativeView; props: ViewProps };
  Text: { view: Label; props: TextProps };
  Image: { view: Image; props: ImageProps };
  LinearGradient: { view: LinearGradient; props: LinearGradientProps };
  MaskedView: { view: MaskedView; props: ViewProps };
  CollectionView: { view: CollectionView; props: CollectionHostProps };
  CollectionCell: { view: NativeView; props: CollectionCellProps };
}

export type ViewPropsMap = {
  [Type in keyof ViewDefinitionMap]: ViewDefinitionMap[Type]["props"];
};

export type ViewPropsUpdateArgs = {
  [K in keyof ViewPropsMap]: [
    view: ViewDefinitionMap[K]["view"],
    type: K,
    props: ViewPropsMap[K],
  ];
}[keyof ViewPropsMap];

export type ViewPropsUpdater = (...args: ViewPropsUpdateArgs) => void;
