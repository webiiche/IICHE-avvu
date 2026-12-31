/** The face steps around the two models: reading the detector's answer, straightening a face, and comparing faces. */

export const DETECT_SIZE = 640;
export const FACE_SIZE = 112;
export const FACE_LENGTH = 128;

/** SFace's own limit for "the same person" is 0.363. Among thousands of faces that also lets in strangers, so those are shown apart. */
export const SURE_MATCH = 0.45;
export const MAYBE_MATCH = 0.363;

export type Face = { x: number; y: number; w: number; h: number; score: number; points: [number, number][] };

type Outputs = Record<string, { data: ArrayLike<number> }>;

function overlap(a: Face, b: Face): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}

/** Faces found by YuNet in a DETECT_SIZE square picture, biggest first. */
export function readFaces(out: Outputs, minScore = 0.8): Face[] {
  const found: Face[] = [];
  const unit = (v: number) => Math.min(1, Math.max(0, v));
  for (const stride of [8, 16, 32]) {
    const across = DETECT_SIZE / stride;
    const cls = out[`cls_${stride}`].data;
    const obj = out[`obj_${stride}`].data;
    const box = out[`bbox_${stride}`].data;
    const kps = out[`kps_${stride}`].data;
    for (let i = 0; i < across * across; i++) {
      const score = Math.sqrt(unit(cls[i]) * unit(obj[i]));
      if (score < minScore) continue;
      const col = i % across;
      const row = Math.floor(i / across);
      const w = Math.exp(box[i * 4 + 2]) * stride;
      const h = Math.exp(box[i * 4 + 3]) * stride;
      const points = [0, 1, 2, 3, 4].map((p): [number, number] => [(col + kps[i * 10 + p * 2]) * stride, (row + kps[i * 10 + p * 2 + 1]) * stride]);
      found.push({ x: (col + box[i * 4]) * stride - w / 2, y: (row + box[i * 4 + 1]) * stride - h / 2, w, h, score, points });
    }
  }
  const kept: Face[] = [];
  for (const face of found.sort((a, b) => b.score - a.score)) {
    if (kept.every((k) => overlap(k, face) < 0.3)) kept.push(face);
  }
  return kept.sort((a, b) => b.w * b.h - a.w * a.h);
}

/** Where SFace expects the eyes, nose and corners of the mouth. */
const PLACES: [number, number][] = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];

/** Turn, size and move that puts the face's points on PLACES, as canvas setTransform(a, b, c, d, e, f). */
export function straighten(points: [number, number][]): [number, number, number, number, number, number] {
  const mean = (list: [number, number][], axis: 0 | 1) => list.reduce((sum, p) => sum + p[axis], 0) / list.length;
  const [sx, sy, tx, ty] = [mean(points, 0), mean(points, 1), mean(PLACES, 0), mean(PLACES, 1)];
  let along = 0;
  let turned = 0;
  let size = 0;
  points.forEach(([px, py], i) => {
    const [x, y, u, v] = [px - sx, py - sy, PLACES[i][0] - tx, PLACES[i][1] - ty];
    along += x * u + y * v;
    turned += x * v - y * u;
    size += x * x + y * y;
  });
  const a = along / size;
  const b = turned / size;
  return [a, b, -b, a, tx - a * sx + b * sy, ty - b * sx - a * sy];
}

/** Length 1, so that comparing two faces is one multiplication per number. Null when it is not a face. */
export function unitFace(values: unknown): Float32Array | null {
  if (!Array.isArray(values) && !ArrayBuffer.isView(values)) return null;
  const list = Array.from(values as ArrayLike<unknown>);
  if (list.length !== FACE_LENGTH || !list.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  const length = Math.hypot(...(list as number[]));
  if (!(length > 0) || !Number.isFinite(length)) return null;
  return Float32Array.from(list as number[], (v) => v / length);
}

export type IndexedPhoto = { id: string; web: string; thumb: string; name: string; folder: string; faces: Float32Array[] };
export type Match = { photo: IndexedPhoto; score: number };

/** Photos with this person, best first. The score of a photo is that of its most similar face. */
export function findMatches(photos: IndexedPhoto[], face: Float32Array, limit = 600): Match[] {
  const hits: Match[] = [];
  for (const photo of photos) {
    let best = -1;
    for (const other of photo.faces) {
      let same = 0;
      for (let i = 0; i < FACE_LENGTH; i++) same += face[i] * other[i];
      if (same > best) best = same;
    }
    if (best >= MAYBE_MATCH) hits.push({ photo, score: best });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}
