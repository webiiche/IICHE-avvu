import { DETECT_SIZE, FACE_SIZE, readFaces, straighten } from '@/lib/face-match';

/** Turns a selfie into face numbers inside the browser. The picture is not sent anywhere. */

type Tensor = { data: Float32Array };
type Session = { inputNames: string[]; outputNames: string[]; run: (feeds: Record<string, unknown>) => Promise<Record<string, Tensor>> };
type Runtime = {
  env: { wasm: { wasmPaths: string; numThreads: number } };
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => Tensor;
  InferenceSession: { create: (url: string, options: { logSeverityLevel: 3 }) => Promise<Session> };
};
type Models = { ort: Runtime; detect: Session; recognise: Session };

export class SelfieError extends Error {}

let models: Promise<Models> | null = null;

export function loadFaceModels(): Promise<Models> {
  models ??= (async () => {
    const url = '/face/ort.wasm.min.mjs';
    const ort = (await import(/* webpackIgnore: true */ url)) as Runtime;
    ort.env.wasm.wasmPaths = '/face/';
    ort.env.wasm.numThreads = 1;
    const detect = await ort.InferenceSession.create('/face/yunet.onnx', { logSeverityLevel: 3 });
    const recognise = await ort.InferenceSession.create('/face/sface.onnx', { logSeverityLevel: 3 });
    return { ort, detect, recognise };
  })().catch((error) => {
    models = null;
    throw error;
  });
  return models;
}

function canvas(size: number) {
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  const ctx = el.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('No canvas');
  ctx.imageSmoothingQuality = 'high';
  return ctx;
}

/** Pixels as the models want them: one colour after the other, 0 to 255. */
function planes(ctx: CanvasRenderingContext2D, size: number, order: [number, number, number]): Float32Array {
  const { data } = ctx.getImageData(0, 0, size, size);
  const count = size * size;
  const out = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    for (let c = 0; c < 3; c++) out[c * count + i] = data[i * 4 + order[c]];
  }
  return out;
}

export async function faceFromPicture(picture: CanvasImageSource, width: number, height: number): Promise<number[]> {
  const { ort, detect, recognise } = await loadFaceModels();
  const scale = DETECT_SIZE / Math.max(width, height);
  const whole = canvas(DETECT_SIZE);
  whole.drawImage(picture, 0, 0, width * scale, height * scale);
  const found = readFaces(await detect.run({
    [detect.inputNames[0]]: new ort.Tensor('float32', planes(whole, DETECT_SIZE, [2, 1, 0]), [1, 3, DETECT_SIZE, DETECT_SIZE]),
  }));
  const face = found[0];
  if (!face) throw new SelfieError('No face was found. Face the camera in good light and try again.');
  if (found[1] && found[1].w * found[1].h > 0.4 * face.w * face.h) throw new SelfieError('There is more than one face. Take the selfie alone.');
  if (face.w < DETECT_SIZE * 0.12) throw new SelfieError('Your face is too small. Come closer to the camera.');

  const cut = canvas(FACE_SIZE);
  cut.setTransform(...straighten(face.points.map(([x, y]) => [x / scale, y / scale])));
  cut.drawImage(picture, 0, 0, width, height);
  const result = await recognise.run({
    [recognise.inputNames[0]]: new ort.Tensor('float32', planes(cut, FACE_SIZE, [0, 1, 2]), [1, 3, FACE_SIZE, FACE_SIZE]),
  });
  return Array.from(result[recognise.outputNames[0]].data);
}
