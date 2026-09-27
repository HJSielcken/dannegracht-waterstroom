<!--
  Marker with an HTML icon. The icon is rebuilt only when `html` or `size` change; for
  cheap per-frame updates, change the icon's element through `element` instead.
-->
<script lang="ts">
  import L from 'leaflet';
  import { onDestroy } from 'svelte';
  import { getMap } from './context';

  interface Props {
    latlng: L.LatLngExpression;
    html: string;
    /** Icon size in px, centred on the position. */
    size: number;
    iconClass?: string;
    options?: L.MarkerOptions;
    tooltip?: string;
    tooltipOptions?: L.TooltipOptions;
    /** The icon's root element, after each rebuild. */
    element?: HTMLElement;
    ondragend?: (latlng: L.LatLng) => void;
  }

  let {
    latlng,
    html,
    size,
    iconClass = '',
    options = {},
    tooltip,
    tooltipOptions,
    element = $bindable(),
    ondragend,
  }: Props = $props();

  const icon = () =>
    L.divIcon({
      className: iconClass,
      html,
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
    });

  // svelte-ignore state_referenced_locally
  const marker = L.marker(latlng, { ...options, icon: icon() })
    .on('dragend', () => ondragend?.(marker.getLatLng()))
    .addTo(getMap());

  $effect(() => {
    marker.setLatLng(latlng);
  });
  $effect(() => {
    marker.setIcon(icon());
    element = marker.getElement();
  });
  $effect(() => {
    if (tooltip === undefined) marker.unbindTooltip();
    else if (marker.getTooltip()) marker.setTooltipContent(tooltip);
    else marker.bindTooltip(tooltip, tooltipOptions);
  });
  onDestroy(() => marker.remove());
</script>
