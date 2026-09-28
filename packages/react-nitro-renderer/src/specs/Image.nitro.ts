import type { View } from './View.nitro';

export type ImageResizeMode = 'cover' | 'contain';

export interface ImageSource {
  uri?: string;
  systemName?: string;
  assetName?: string;
}

export interface Image extends View {
  source: ImageSource;
  resizeMode: ImageResizeMode;
  tintColor?: number;
}
