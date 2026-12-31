import { generateKeyPairSync } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { findMatches, readFaces, straighten, unitFace, type IndexedPhoto } from '@/lib/face-match';
import { checkPhotoLink, folderId, photoLink, readIndex } from '@/lib/photo-drive';

const face = (...start: number[]) => unitFace([...start, ...Array(128 - start.length).fill(0)])!;
const photo = (id: string, ...faces: Float32Array[]): IndexedPhoto => ({ id, web: 'w', thumb: 't', name: `${id}.jpg`, folder: '', faces });

describe('face matching', () => {
  it('finds the photos of one person, best first, and leaves out strangers', () => {
    const photos = [photo('stranger', face(0, 1)), photo('empty'), photo('group', face(0, 1), face(1, 1)), photo('alone', face(1))];
    expect(findMatches(photos, face(1)).map((m) => m.photo.id)).toEqual(['alone', 'group']);
  });
  it('refuses anything that is not 128 real numbers', () => {
    for (const bad of [null, 'x', [1, 2], Array(128).fill(0), Array(128).fill('1'), Array(128).fill(NaN), Array(128).fill(1e308)]) expect(unitFace(bad)).toBeNull();
  });
  it('puts a turned, enlarged face back on the places the model expects', () => {
    const places: [number, number][] = [[38.2946, 51.6963], [73.5318, 51.5014], [56.0252, 71.7366], [41.5493, 92.3655], [70.7299, 92.2041]];
    const moved = places.map(([x, y]): [number, number] => [-3 * y + 500, 3 * x + 40]);
    const [a, b, c, d, e, f] = straighten(moved);
    moved.forEach(([x, y], i) => {
      expect(a * x + c * y + e).toBeCloseTo(places[i][0], 3);
      expect(b * x + d * y + f).toBeCloseTo(places[i][1], 3);
    });
  });
  it('reads one face when the detector marks it twice', () => {
    const out: Record<string, { data: Float32Array }> = {};
    for (const s of [8, 16, 32]) {
      const n = (640 / s) ** 2;
      for (const [key, size] of [['cls', 1], ['obj', 1], ['bbox', 4], ['kps', 10]] as const) out[`${key}_${s}`] = { data: new Float32Array(n * size) };
    }
    for (const cell of [210, 211]) {
      out.cls_32.data[cell] = out.obj_32.data[cell] = cell === 210 ? 0.95 : 0.9;
      out.bbox_32.data.set([0, 0, Math.log(5), Math.log(5)], cell * 4);
    }
    const faces = readFaces(out);
    expect(faces).toHaveLength(1);
    expect(faces[0].x).toBeCloseTo(240, 3);
    expect(faces[0].w).toBeCloseTo(160, 3);
  });
});

describe('photo folder', () => {
  beforeEach(() => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } });
    process.env.GOOGLE_DRIVE_KEY = JSON.stringify({ client_email: 'a@b.c', private_key: privateKey });
  });
  it('accepts the link or the id of the folder', () => {
    const id = '1AbC_dEf-ghijk';
    for (const link of [id, `https://drive.google.com/drive/folders/${id}?usp=sharing`, `https://drive.google.com/drive/u/0/folders/${id}`, `https://drive.google.com/open?id=${id}`]) expect(folderId(link)).toBe(id);
    expect(folderId('')).toBeNull();
    expect(folderId("x' or name = 'y")).toBeNull();
  });
  it('reads the faces as the notebook writes them', () => {
    const bytes = Int8Array.from([127, -127, ...Array(126).fill(0)]);
    const [read] = readIndex({ photos: [{ id: 'p', web: 'w', thumb: 't', name: 'n', folder: '', faces: [Buffer.from(bytes.buffer).toString('base64')] }] });
    expect(read.faces[0][0]).toBeCloseTo(Math.SQRT1_2);
    expect(read.faces[0][1]).toBeCloseTo(-Math.SQRT1_2);
  });
  it('only accepts its own links, unchanged and in time', () => {
    const now = Date.UTC(2026, 11, 31);
    const link = (name = '') => new URL(photoLink('file-1', name, now), 'https://x').searchParams;
    expect(checkPhotoLink(link('Día 1.jpg'), now)).toEqual({ id: 'file-1', name: 'Día 1.jpg' });
    expect(checkPhotoLink(link(), now + 60 * 60_000)).not.toBeNull();
    expect(checkPhotoLink(link(), now + 121 * 60_000)).toBeNull();
    for (const [key, value] of [['id', 'file-2'], ['until', '9999999999'], ['name', 'x'], ['sig', '']]) {
      const changed = link();
      changed.set(key, value);
      expect(checkPhotoLink(changed, now)).toBeNull();
    }
    delete process.env.GOOGLE_DRIVE_KEY;
    expect(checkPhotoLink(link(), now)).toBeNull();
  });
});
