<script lang="ts">
  import L from 'leaflet';
  import { onDestroy } from 'svelte';
  import { getMap } from './context';

  interface Props {
    latlngs: L.LatLngExpression[][];
    options?: L.PolylineOptions;
  }

  let { latlngs, options = {} }: Props = $props();

  // svelte-ignore state_referenced_locally
  const layer = L.polygon(latlngs, options).addTo(getMap());
  $effect(() => {
    layer.setLatLngs(latlngs);
  });
  $effect(() => {
    layer.setStyle(options);
  });
  onDestroy(() => layer.remove());
</script>
