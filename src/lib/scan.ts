import type { ReaderOptions } from 'zxing-wasm/reader';

/**
 * Reads food barcodes (UPC and EAN) from camera frames or a photo. iPhone Safari
 * has no built-in barcode reader, so this uses ZXing compiled to WebAssembly.
 * It loads only when you open the scanner, from this app's own files, never a CDN.
 */
let ready: Promise<typeof import('zxing-wasm/reader')> | null = null;
const load = () =>
  (ready ??= (async () => {
    const [mod, wasm] = await Promise.all([import('zxing-wasm/reader'), import('zxing-wasm/reader/zxing_reader.wasm?url')]);
    await mod.prepareZXingModule({
      overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasm.default : prefix + path) },
      fireImmediately: true
    });
    return mod;
  })().catch((e) => {
    ready = null;
    throw e;
  }));

const OPTS: ReaderOptions = {
  formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'],
  tryHarder: true,
  tryRotate: true,
  maxNumberOfSymbols: 1
};

/** Keeps only codes that look like a real product number (8, 12 or 13 digits). */
const good = (t: string) => /^\d{8}$|^\d{12,13}$/.test(t);

export const warmUp = () => load().then(() => undefined);

export const readCode = async (input: ImageData | Blob): Promise<string | null> => {
  const z = await load();
  const out = await z.readBarcodes(input, OPTS);
  const hit = out.find((r) => r.isValid && good(r.text));
  return hit ? hit.text : null;
};
