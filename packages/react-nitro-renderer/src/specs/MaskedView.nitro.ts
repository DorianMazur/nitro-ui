import type { View } from './View.nitro';

/** The first child is the alpha mask; subsequent children are the content. */
export interface MaskedView extends View {}
