import type { View } from './View.nitro';

export interface Point { x: number; y: number; }

export interface LinearGradient extends View {
  colors: number[];
  locations?: number[];
  start: Point;
  end: Point;
}
