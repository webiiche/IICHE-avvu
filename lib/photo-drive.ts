import { createHmac, createSign, timingSafeEqual } from 'node:crypto';
import { unitFace, type IndexedPhoto } from '@/lib/face-match';

/**
 * Reads the event photos and their face index from Google Drive. Server only.
 * tools/photo-finder.ipynb makes the index and the small copies, inside the photo folder.
 * Nothing about the photos or the faces is kept in Supabase.
 */
const WORK_FOLDER = 'Photo finder files';
const INDEX_FILE = 'face-index.json';
const API = 'https://www.googleapis.com/drive/v3/files';
const INDEX_AGE_MS = 5 * 60_000;
export const LINK_SECONDS = 2 * 60 * 60;

type Key = { client_email: string; private_key: string };

function driveKey(): Key | null {
  try {
    const key = JSON.parse(process.env.GOOGLE_DRIVE_KEY || '') as Key;
    return key.client_email && key.private_key ? key : null;
  } catch {
    return null;
  }
}

/** Accepts the folder's link or only its id. */
export function folderId(value: string | undefined): string | null {
  const text = (value || '').trim();
  return text.match(/\/folders\/([\w-]{10,})/)?.[1] ?? text.match(/[?&]id=([\w-]{10,})/)?.[1] ?? text.match(/^[\w-]{10,}$/)?.[0] ?? null;
}

export function photoDriveReady(): boolean {
  return Boolean(driveKey() && folderId(process.env.PHOTO_DRIVE_FOLDER));
}

let token: { value: string; until: number } | null = null;

async function accessToken(): Promise<string> {
  if (token && token.until > Date.now()) return token.value;
  const key = driveKey();
  if (!key) throw new Error('GOOGLE_DRIVE_KEY is missing');
  const now = Math.floor(Date.now() / 1000);
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claim = `${part({ alg: 'RS256', typ: 'JWT' })}.${part({
    iss: key.client_email,
    scope: 'https://www.googleapis.com/auth/drive.readonly',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign('RSA-SHA256').update(claim).sign(key.private_key, 'base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${claim}.${signature}` }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Google sign-in failed (${res.status})`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, until: Date.now() + (data.expires_in - 120) * 1000 };
  return token.value;
}

async function drive(path: string): Promise<Response> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${await accessToken()}` }, cache: 'no-store' });
  if (!res.ok) throw new Error(`Google Drive answered ${res.status}`);
  return res;
}

export function openDriveFile(id: string): Promise<Response> {
  return drive(`/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`);
}

async function childId(parent: string, name: string): Promise<string | null> {
  const q = `'${parent}' in parents and name = '${name}' and trashed = false`;
  const params = new URLSearchParams({ q, fields: 'files(id)', orderBy: 'modifiedTime desc', pageSize: '1', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
  const data = (await (await drive(`?${params}`)).json()) as { files?: { id: string }[] };
  return data.files?.[0]?.id ?? null;
}

type RawIndex = { photos?: (Omit<IndexedPhoto, 'faces'> & { faces: string[] })[] };

/** Each face is stored as 128 signed bytes in base64. */
export function readIndex(raw: RawIndex): IndexedPhoto[] {
  return (raw.photos ?? []).map((photo) => ({
    ...photo,
    faces: photo.faces
      .map((face) => {
        const bytes = Buffer.from(face, 'base64');
        return unitFace(new Int8Array(bytes.buffer, bytes.byteOffset, bytes.length));
      })
      .filter((face): face is Float32Array => face !== null),
  }));
}

let index: { photos: IndexedPhoto[]; until: number } | null = null;

/** Every photo in the index. Empty when the photos have not been read yet. */
export async function photoIndex(): Promise<IndexedPhoto[]> {
  if (index && index.until > Date.now()) return index.photos;
  const root = folderId(process.env.PHOTO_DRIVE_FOLDER);
  if (!root) throw new Error('PHOTO_DRIVE_FOLDER is missing');
  const work = await childId(root, WORK_FOLDER);
  const file = work && (await childId(work, INDEX_FILE));
  if (!file) return [];
  const photos = readIndex((await (await openDriveFile(file)).json()) as RawIndex);
  index = { photos, until: Date.now() + INDEX_AGE_MS };
  return photos;
}

function sign(id: string, until: string, name: string): string {
  return createHmac('sha256', driveKey()?.private_key ?? '').update(JSON.stringify(['photo', id, until, name])).digest('base64url');
}

/** A link to one Drive file that works for two hours. With a name it downloads, without one it shows. */
export function photoLink(id: string, name = '', now = Date.now()): string {
  // Rounded, so that searching again gives the same links and the browser can reuse the pictures.
  const step = LINK_SECONDS / 2;
  const until = String((Math.floor(now / 1000 / step) + 2) * step);
  return `/api/find-photos/file?${new URLSearchParams({ id, until, name, sig: sign(id, until, name) })}`;
}

export function checkPhotoLink(params: URLSearchParams, now = Date.now()): { id: string; name: string } | null {
  const [id, until, name, sig] = ['id', 'until', 'name', 'sig'].map((key) => params.get(key) ?? '');
  if (!driveKey() || !id || !(Number(until) * 1000 > now)) return null;
  const given = Buffer.from(sig);
  const right = Buffer.from(sign(id, until, name));
  return given.length === right.length && timingSafeEqual(given, right) ? { id, name } : null;
}
