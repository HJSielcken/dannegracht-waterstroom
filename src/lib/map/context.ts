// The Leaflet map of the nearest <LeafletMap>, for the layer components inside it.
import { getContext, setContext } from 'svelte';
import type L from 'leaflet';

const KEY = Symbol('leaflet-map');

/** Called by <LeafletMap>; `get` returns the map once it exists (children render after that). */
export function setMap(get: () => L.Map | undefined): void {
  setContext(KEY, get);
}

export function getMap(): L.Map {
  const map = getContext<(() => L.Map | undefined) | undefined>(KEY)?.();
  if (!map) throw new Error('Leaflet layer outside <LeafletMap>');
  return map;
}
