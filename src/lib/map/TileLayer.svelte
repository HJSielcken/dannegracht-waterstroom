<script lang="ts">
  import L from 'leaflet';
  import { onDestroy } from 'svelte';
  import { getMap } from './context';

  let { url, options = {} }: { url: string; options?: L.TileLayerOptions } = $props();

  // svelte-ignore state_referenced_locally
  const layer = L.tileLayer(url, options).addTo(getMap());
  onDestroy(() => layer.remove());
</script>
