import { describe, it, expect } from 'vitest';
import { buildRows } from '@/components/PhotoGrid';
import type { Photo } from '@/lib/mock-data';

function make(id: string, dateTaken?: string): Photo {
  return {
    id,
    filename: `${id}.jpg`,
    path: `${id}.jpg`,
    folder: 'f',
    type: 'image',
    width: 10,
    height: 10,
    thumbnailUrl: '',
    fullUrl: '',
    fileSize: 1,
    metadata: { dateTaken },
    createdAt: '',
  } as Photo;
}

const photos = [
  make('a', '2024-05-01T10:00:00'),
  make('b', '2024-06-01T10:00:00'),
  make('c', '2024-05-02T10:00:00'),
];

describe('buildRows', () => {
  it('inserts month headers when grouping is on', () => {
    const rows = buildRows(photos, 2, true);
    expect(rows.filter((r) => r.type === 'header').map((r) => (r as { label: string }).label))
      .toEqual(['May 2024', 'June 2024']);
  });

  it('returns flat photo rows without headers when grouping is off', () => {
    const rows = buildRows(photos, 2, false);
    expect(rows.every((r) => r.type === 'photos')).toBe(true);
    expect(rows).toHaveLength(2);
    // item order is preserved exactly as given (i.e. as sorted by the backend)
    const ids = rows.flatMap((r) => (r.type === 'photos' ? r.photos.map((p) => p.id) : []));
    expect(ids).toEqual(['a', 'b', 'c']);
  });

  it('returns nothing for non-positive column counts', () => {
    expect(buildRows(photos, 0, true)).toEqual([]);
  });
});
