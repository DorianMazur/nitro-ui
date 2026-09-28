import { createNitroRenderer } from './NitroRendererHostConfig';

export const renderer = createNitroRenderer();

export function flushSync(work: () => void) {
  renderer.flushSyncFromReconciler(work);
}
