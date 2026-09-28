import { createContext, useContext } from 'react';
import type { EdgeInsets } from '../specs/EdgeInsets';

export const SafeAreaContext = createContext<EdgeInsets | null>(null);

export function useSafeAreaInsets(): EdgeInsets {
  const insets = useContext(SafeAreaContext);
  if (insets == null) { throw new Error('Safe-area insets require renderRoot'); }
  return insets;
}
