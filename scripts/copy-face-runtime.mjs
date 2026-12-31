// The browser loads these files directly, because webpack cannot bundle them. Runs before dev and build.
import { copyFileSync } from 'node:fs';

for (const file of ['ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) {
  copyFileSync(new URL(`../node_modules/onnxruntime-web/dist/${file}`, import.meta.url), new URL(`../public/face/${file}`, import.meta.url));
}
