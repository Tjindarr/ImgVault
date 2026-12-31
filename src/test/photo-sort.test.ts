import { describe, it, expect } from 'vitest';
import { SORT_OPTIONS, DEFAULT_SORT, parseSortValue, sortPhotos } from '@/lib/photo-sort';
import type { Photo } from '@/lib/mock-data';

function photo(id: string, overrides: Partial<Photo> & { dateTaken?: string }): Photo {
  const { dateTaken, ...rest } = overrides;
  return {
    id,
    filename: `${id}.jpg`,
    path: `${id}.jpg`,
    folder: 'f',
    type: 'image',
    width: 100,
    height: 100,
    thumbnailUrl: '',
    fullUrl: '',
    fileSize: 0,
    metadata: { dateTaken },
    createdAt: '',
    ...rest,
  } as Photo;
}

const photos: Photo[] = [
  photo('p1', { filename: 'IMG_0010.jpg', fileSize: 100, dateTaken: '2024-01-10T10:00:00' }),
  photo('p2', { filename: 'clip_b.mov', fileSize: 900, type: 'video', duration: 30, dateTaken: '2024-03-01T10:00:00' }),
  photo('p3', { filename: 'Alpha.png', fileSize: 50, dateTaken: '2023-12-01T10:00:00' }),
  photo('p4', { filename: 'clip_a.mp4', fileSize: 900, type: 'video', duration: 90.5, dateTaken: '2024-02-01T10:00:00' }),
  photo('p5', { filename: 'nodate.jpg', fileSize: 400 }),
];

const ids = (list: Photo[]) => list.map((p) => p.id);

describe('parseSortValue', () => {
  it('resolves known values', () => {
    expect(parseSortValue('size-desc')).toEqual({ sort: 'size', order: 'desc' });
    expect(parseSortValue('name-asc')).toEqual({ sort: 'name', order: 'asc' });
  });

  it('falls back to the default for unknown or empty values', () => {
    expect(parseSortValue('bogus')).toEqual(parseSortValue(DEFAULT_SORT));
    expect(parseSortValue(null)).toEqual(parseSortValue(DEFAULT_SORT));
    expect(parseSortValue(undefined)).toEqual(parseSortValue(DEFAULT_SORT));
  });

  it('has unique values for every option', () => {
    const values = SORT_OPTIONS.map((o) => o.value);
    expect(new Set(values).size).toBe(values.length);
  });
});

describe('sortPhotos (mock-data fallback)', () => {
  it('sorts by date newest first by default, undated last', () => {
    expect(ids(sortPhotos(photos, 'date', 'desc'))).toEqual(['p2', 'p4', 'p1', 'p3', 'p5']);
  });

  it('sorts by date oldest first, undated still last', () => {
    expect(ids(sortPhotos(photos, 'date', 'asc'))).toEqual(['p3', 'p1', 'p4', 'p2', 'p5']);
  });

  it('sorts by size both directions', () => {
    expect(ids(sortPhotos(photos, 'size', 'desc')).slice(0, 2)).toEqual(['p4', 'p2']);
    expect(ids(sortPhotos(photos, 'size', 'asc'))[0]).toBe('p3');
  });

  it('sorts names case-insensitively', () => {
    expect(ids(sortPhotos(photos, 'name', 'asc'))).toEqual(['p3', 'p4', 'p2', 'p1', 'p5']);
  });

  it('puts videos with a duration before photos when sorting by duration', () => {
    expect(ids(sortPhotos(photos, 'duration', 'desc')).slice(0, 2)).toEqual(['p4', 'p2']);
  });

  it('groups by type with date as the secondary key', () => {
    expect(ids(sortPhotos(photos, 'type', 'asc'))).toEqual(['p3', 'p1', 'p5', 'p4', 'p2']);
  });

  it('does not mutate the input array', () => {
    const copy = [...photos];
    sortPhotos(photos, 'size', 'asc');
    expect(ids(photos)).toEqual(ids(copy));
  });
});
