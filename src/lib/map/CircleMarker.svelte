<script lang="ts">
  import L from 'leaflet';
  import { onDestroy } from 'svelte';
  import { getMap } from './context';

  interface Props {
    latlng: L.LatLngExpression;
    options?: L.CircleMarkerOptions;
    tooltip?: string;
    onclick?: () => void;
  }

  let { latlng, options = {}, tooltip, onclick }: Props = $props();

  // svelte-ignore state_referenced_locally
  const layer = L.circleMarker(latlng, options)
    .on('click', () => onclick?.())
    .addTo(getMap());
  $effect(() => {
    layer.setLatLng(latlng);
  });
  $effect(() => {
    layer.setStyle(options);
  });
  $effect(() => {
    if (tooltip === undefined) layer.unbindTooltip();
    else if (layer.getTooltip()) layer.setTooltipContent(tooltip);
    else layer.bindTooltip(tooltip);
  });
  onDestroy(() => layer.remove());
</script>
