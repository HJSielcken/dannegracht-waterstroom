<!-- A boat on the map: a top-view hull, true to scale when zoomed in, turned to its course. -->
<script lang="ts">
  import { Marker } from 'svelte-maplibre-gl';
  import Tooltip from '$lib/map/Tooltip.svelte';
  import type { Boat } from '$lib/types';
  import { turnTowards } from '$lib/ui/field';

  interface Props {
    boat: Boat;
    label: number;
    /** Metres per screen pixel at the current zoom. */
    metresPerPixel: number;
  }

  let { boat, label, metresPerPixel }: Props = $props();

  /** Smallest on-screen boat size, so small boats stay visible when zoomed out. */
  const MIN_BOAT_PX = 26;

  // True-to-scale when zoomed in, never smaller than MIN_BOAT_PX.
  const lengthPx = $derived(Math.max(MIN_BOAT_PX, boat.lengthM / metresPerPixel));
  const box = $derived(Math.ceil(lengthPx * 1.1));
  const widthPx = $derived(Math.max(lengthPx * 0.42, lengthPx * (boat.beamM / boat.lengthM)));
  const hull = $derived(boat.source === 'ais' ? 'var(--boat-ais)' : 'var(--boat-virtual)');
  const lnglat = $derived<[number, number]>([boat.position.lon, boat.position.lat]);

  /** Rotation of the hull, not wrapped, so the CSS transition turns it the short way round. */
  let angle = 0;
  const rotation = $derived((angle = turnTowards(angle, boat.courseDeg)));

  const tooltip = $derived([
    `${label}. ${boat.name ?? boat.id}`,
    `${boat.lengthM.toFixed(1)} × ${boat.beamM.toFixed(1)} m, diepgang ${boat.draughtM.toFixed(1)} m`,
    `waterverplaatsing ≈ ${boat.displacementM3.toFixed(1)} m³, massa ≈ ${(boat.massKg / 1000).toFixed(1)} t`,
    `${(boat.speedMs * 3.6).toFixed(1)} km/u, koers ${boat.courseDeg.toFixed(0)}°`,
  ]);

  let hover = $state(false);
</script>

<Marker {lnglat} class="boat-icon">
  {#snippet content()}
    <div
      class="boat-icon__box"
      role="img"
      aria-label={tooltip[0]}
      style:width="{box}px"
      style:height="{box}px"
      onmouseenter={() => (hover = true)}
      onmouseleave={() => (hover = false)}
    >
      <div class="boat-icon__rot" style:transform="rotate({rotation.toFixed(1)}deg)">
        <svg
          class="boat-icon__svg"
          viewBox="0 0 20 48"
          preserveAspectRatio="none"
          width={widthPx.toFixed(1)}
          height={lengthPx.toFixed(1)}
        >
          <path
            d="M10 1 C16 9 18.5 17 18.5 28 L18.5 43 Q10 47.5 1.5 43 L1.5 28 C1.5 17 4 9 10 1 Z"
            fill={hull}
            stroke="#fff"
            stroke-width="1.2"
          />
          <rect x="5.5" y="20" width="9" height="13" rx="2" fill="#fff" opacity="0.85" />
          <path
            d="M10 5 L10 16"
            stroke="#fff"
            stroke-width="1.4"
            stroke-linecap="round"
            opacity="0.7"
          />
        </svg>
      </div>
      <div class="boat-icon__label boat-badge--{boat.source}">{label}</div>
    </div>
  {/snippet}
</Marker>
<Tooltip {lnglat} open={hover} offset={box / 2} lines={tooltip} />
