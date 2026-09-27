<!-- The flow field as arrows and moving particles (FlowLayer, a canvas overlay). -->
<script lang="ts">
  import { onDestroy } from 'svelte';
  import { getMapContext } from 'svelte-maplibre-gl';
  import type { FlowField, LatLon, Vec2 } from '$lib/types';
  import { FlowLayer } from '$lib/ui/flowLayer';

  interface Props {
    field: FlowField | null;
    toLatLon: (v: Vec2) => LatLon;
    toMetric: (p: LatLon) => Vec2;
    showArrows?: boolean;
    showParticles?: boolean;
  }

  let { field, toLatLon, toMetric, showArrows = true, showParticles = true }: Props = $props();

  const layer = new FlowLayer({ toLatLon: (v) => toLatLon(v), toMetric: (p) => toMetric(p) }).addTo(
    getMapContext().map!,
  );
  $effect(() => {
    if (field) layer.setField(field);
  });
  $effect(() => {
    layer.showArrows = showArrows;
    layer.showParticles = showParticles;
  });
  onDestroy(() => layer.remove());
</script>
