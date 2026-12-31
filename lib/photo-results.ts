import { SURE_MATCH, findMatches, type IndexedPhoto } from '@/lib/face-match';
import { photoLink } from '@/lib/photo-drive';

export type FoundPhoto = { id: string; name: string; folder: string; sure: boolean; thumb: string; view: string; copy: string; original: string };

export function photoResults(photos: IndexedPhoto[], face: Float32Array): FoundPhoto[] {
  return findMatches(photos, face).map(({ photo, score }) => ({
    id: photo.id,
    name: photo.name,
    folder: photo.folder,
    sure: score >= SURE_MATCH,
    thumb: photoLink(photo.thumb),
    view: photoLink(photo.web),
    copy: photoLink(photo.web, `${photo.name.replace(/\.[^.]+$/, '')}.jpg`),
    original: photoLink(photo.id, photo.name),
  }));
}
