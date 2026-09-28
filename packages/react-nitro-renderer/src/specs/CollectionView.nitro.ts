import type { View } from './View.nitro';
import type { EdgeInsets } from './EdgeInsets';

export interface CollectionItem {
  key: string;
  type: string;
}

export interface CollectionView extends View {
  items: CollectionItem[];
  itemSize: number;
  horizontal: boolean;
  contentInset: EdgeInsets;
  scrollIndicatorInsets: EdgeInsets;
  showsScrollIndicator: boolean;
  onRenderCell?: (cellId: number, index: number, container: View) => void;
}
