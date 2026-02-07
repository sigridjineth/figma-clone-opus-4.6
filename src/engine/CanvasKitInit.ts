/**
 * Singleton loader for CanvasKit WASM.
 * Caches the CanvasKit instance once loaded so subsequent calls return immediately.
 */
import type { CanvasKit } from 'canvaskit-wasm';
import CanvasKitInit from 'canvaskit-wasm';

let canvasKitInstance: CanvasKit | null = null;
let loadingPromise: Promise<CanvasKit> | null = null;

/**
 * Returns the cached CanvasKit instance, or loads it if not yet initialized.
 * Safe to call multiple times -- only one WASM load will ever be triggered.
 */
export function getCanvasKit(): Promise<CanvasKit> {
  if (canvasKitInstance) {
    return Promise.resolve(canvasKitInstance);
  }

  if (!loadingPromise) {
    loadingPromise = CanvasKitInit({
      locateFile: (file: string) => `/${file}`,
    }).then((ck) => {
      canvasKitInstance = ck;
      return ck;
    });
  }

  return loadingPromise;
}

/**
 * Returns the CanvasKit instance synchronously.
 * Throws if CanvasKit has not been loaded yet -- call getCanvasKit() first.
 */
export function getCanvasKitSync(): CanvasKit {
  if (!canvasKitInstance) {
    throw new Error('CanvasKit not loaded. Await getCanvasKit() before calling getCanvasKitSync().');
  }
  return canvasKitInstance;
}
