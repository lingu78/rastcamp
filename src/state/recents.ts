import { PLACE_ZOOM } from '@/data/places';

import type { SearchedPlace } from './searchedPlace';
import { loadJson, saveJson } from './persist';
import { createStore, useStore } from './store';

const STORAGE_KEY = 'rastcamp.recents.v1';
const MAX_RECENTS = 6;

/**
 * Recently chosen search results ("Senaste" in the search), newest first. Stored on the device
 * only, like favourites; never sent anywhere. A place in the app is kept by key and looked up in
 * the current data (it disappears if the place is gone from OpenStreetMap).
 */
export type Recent = { kind: 'place'; place: SearchedPlace } | { kind: 'poi'; key: string };

export const recentsStore = createStore<readonly Recent[]>([]);

const isRecent = (value: unknown): value is Recent => {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  if (r.kind === 'poi') return typeof r.key === 'string';
  if (r.kind !== 'place' || typeof r.place !== 'object' || r.place === null) return false;
  const p = r.place as Record<string, unknown>;
  return (
    typeof p.name === 'string' &&
    typeof p.type === 'string' &&
    p.type in PLACE_ZOOM &&
    typeof p.lat === 'number' &&
    typeof p.lon === 'number' &&
    typeof p.country === 'string' &&
    (p.near === null || typeof p.near === 'string')
  );
};

const isRecentList = (value: unknown): value is Recent[] =>
  Array.isArray(value) && value.every(isRecent);

const sameRecent = (a: Recent, b: Recent): boolean =>
  a.kind === 'poi'
    ? b.kind === 'poi' && a.key === b.key
    : b.kind === 'place' &&
      a.place.name === b.place.name &&
      a.place.lat === b.place.lat &&
      a.place.lon === b.place.lon;

export async function restoreRecents(): Promise<void> {
  const saved = await loadJson(STORAGE_KEY, isRecentList);
  if (saved) recentsStore.set(saved.slice(0, MAX_RECENTS));
}

function add(recent: Recent): void {
  recentsStore.set((prev) => {
    const next = [recent, ...prev.filter((r) => !sameRecent(r, recent))].slice(0, MAX_RECENTS);
    void saveJson(STORAGE_KEY, next);
    return next;
  });
}

export function addRecentPlace(place: SearchedPlace): void {
  add({
    kind: 'place',
    place: {
      name: place.name,
      type: place.type,
      lat: place.lat,
      lon: place.lon,
      country: place.country,
      near: place.near,
    },
  });
}

export function addRecentPoi(key: string): void {
  add({ kind: 'poi', key });
}

export function clearRecents(): void {
  recentsStore.set([]);
  void saveJson(STORAGE_KEY, []);
}

export function useRecents(): readonly Recent[] {
  return useStore(recentsStore);
}
