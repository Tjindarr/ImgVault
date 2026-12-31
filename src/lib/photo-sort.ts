import type { Photo } from './mock-data';

export type SortKey = 'date' | 'name' | 'size' | 'duration' | 'type';
export type SortOrder = 'asc' | 'desc';

export interface SortOption {
  /** Stable value used in the UI and persisted in localStorage. */
  value: string;
  label: string;
  sort: SortKey;
  order: SortOrder;
}

export const SORT_OPTIONS: SortOption[] = [
  { value: 'date-desc', label: 'Newest first', sort: 'date', order: 'desc' },
  { value: 'date-asc', label: 'Oldest first', sort: 'date', order: 'asc' },
  { value: 'name-asc', label: 'Name A–Z', sort: 'name', order: 'asc' },
  { value: 'name-desc', label: 'Name Z–A', sort: 'name', order: 'desc' },
  { value: 'size-desc', label: 'Largest first', sort: 'size', order: 'desc' },
  { value: 'size-asc', label: 'Smallest first', sort: 'size', order: 'asc' },
  { value: 'duration-desc', label: 'Longest first', sort: 'duration', order: 'desc' },
  { value: 'duration-asc', label: 'Shortest first', sort: 'duration', order: 'asc' },
  { value: 'type-asc', label: 'Photos first', sort: 'type', order: 'asc' },
  { value: 'type-desc', label: 'Videos first', sort: 'type', order: 'desc' },
];

export const DEFAULT_SORT = 'date-desc';
export const SORT_STORAGE_KEY = 'imgvault-sort';

/** Resolve a stored/URL sort value to its key and direction; unknown values fall back. */
export function parseSortValue(value: string | null | undefined): { sort: SortKey; order: SortOrder } {
  const match = SORT_OPTIONS.find((o) => o.value === value);
  const option = match ?? SORT_OPTIONS.find((o) => o.value === DEFAULT_SORT)!;
  return { sort: option.sort, order: option.order };
}

function compareNullable(a: string | number | null | undefined, b: string | number | null | undefined): number {
  const aMissing = a === null || a === undefined || a === '';
  const bMissing = b === null || b === undefined || b === '';
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1; // missing values always last
  if (bMissing) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
}

/**
 * Client-side sort used only by the offline mock-data fallback — the real
 * backend sorts in SQL (see backend/database.py build_photo_order_by).
 * Mirrors it: nulls last, `date` secondary for type, id as tiebreaker.
 */
export function sortPhotos(photos: Photo[], sort: SortKey, order: SortOrder): Photo[] {
  const dir = order === 'asc' ? 1 : -1;
  const keyOf = (p: Photo): string | number | null | undefined => {
    switch (sort) {
      case 'name':
        return p.filename;
      case 'size':
        return p.fileSize;
      case 'duration':
        return p.duration;
      case 'type':
        return p.type;
      case 'date':
      default:
        return p.metadata?.dateTaken;
    }
  };
  return [...photos].sort((a, b) => {
    const primary = compareNullable(keyOf(a), keyOf(b));
    // compareNullable already puts nulls last regardless of direction
    if (primary !== 0) {
      const aMissing = keyOf(a) === null || keyOf(a) === undefined || keyOf(a) === '';
      const bMissing = keyOf(b) === null || keyOf(b) === undefined || keyOf(b) === '';
      return aMissing || bMissing ? primary : primary * dir;
    }
    if (sort === 'type') {
      const secondary = compareNullable(a.metadata?.dateTaken, b.metadata?.dateTaken);
      if (secondary !== 0) return secondary * dir;
    }
    return dir * String(a.id).localeCompare(String(b.id));
  });
}
