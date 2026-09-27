<!-- Hover label above a point on the map, shown while `open` holds. -->
<script lang="ts">
  import type { LngLatLike, PopupOptions } from 'maplibre-gl';
  import { Popup } from 'svelte-maplibre-gl';

  interface Props {
    lnglat: LngLatLike;
    open: boolean;
    lines: string[];
    /** Distance in px between the point and the label. */
    offset?: PopupOptions['offset'];
  }

  let { lnglat, open, lines, offset }: Props = $props();
</script>

<Popup
  {lnglat}
  {open}
  {offset}
  anchor="bottom"
  class="map-tooltip"
  maxWidth="none"
  closeButton={false}
  closeOnClick={false}
>
  {#each lines as line, i (i)}
    <div class:map-tooltip__title={i === 0}>{line}</div>
  {/each}
</Popup>
