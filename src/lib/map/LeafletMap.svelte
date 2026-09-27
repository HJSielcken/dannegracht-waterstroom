<!--
  Thin Svelte wrapper around a Leaflet map. Layer components (TileLayer, Polygon, Marker, ...)
  inside it add themselves to the map and remove themselves when they unmount.
-->
<script lang="ts">
  import L from 'leaflet';
  import type { Snippet } from 'svelte';
  import { setMap } from './context';

  interface Props {
    center: L.LatLngExpression;
    zoom: number;
    options?: L.MapOptions;
    /** The Leaflet map, for calls such as fitBounds or invalidateSize. */
    map?: L.Map;
    onclick?: (e: L.LeafletMouseEvent) => void;
    class?: string;
    children?: Snippet;
  }

  let {
    center,
    zoom,
    options = {},
    map = $bindable(),
    onclick,
    class: className = '',
    children,
  }: Props = $props();

  let leaflet = $state.raw<L.Map>();
  setMap(() => leaflet);

  function create(node: HTMLElement) {
    const m = L.map(node, options).setView(center, zoom);
    m.on('click', (e) => onclick?.(e));
    leaflet = m;
    map = m;
    return () => {
      m.remove();
      leaflet = undefined;
      map = undefined;
    };
  }
</script>

<div class={className} {@attach create}>
  {#if leaflet}
    {@render children?.()}
  {/if}
</div>
