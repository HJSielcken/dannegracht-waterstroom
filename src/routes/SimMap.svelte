<!-- The map: water, structures, flow field, probes, boats and the point inspector. -->
<script lang="ts">
  import type {
    GeoJSONSourceSpecification,
    Map as MapLibreMap,
    MapLayerMouseEvent,
    MapMouseEvent,
    Marker as MapLibreMarker,
  } from 'maplibre-gl';
  import { untrack } from 'svelte';
  import {
    CircleLayer,
    CustomControl,
    FillLayer,
    GeoJSONSource,
    LineLayer,
    MapLibre,
    Marker,
    NavigationControl,
    Popup,
    RasterLayer,
    RasterTileSource,
  } from 'svelte-maplibre-gl';
  // Loads MapLibre's web worker through Vite; its default worker fails in a Vite build.
  import 'svelte-maplibre-gl/vite';
  import FlowOverlay from '$lib/map/FlowOverlay.svelte';
  import Tooltip from '$lib/map/Tooltip.svelte';
  import type { Simulation } from '$lib/simulation.svelte';
  import type { LatLon } from '$lib/types';
  import { compassLabel, speedColour } from '$lib/ui/field';
  import BoatMarker from './BoatMarker.svelte';

  interface Props {
    sim: Simulation;
    showArrows: boolean;
    showParticles: boolean;
    showTiles: boolean;
    map?: MapLibreMap;
  }

  let { sim, showArrows, showParticles, showTiles, map = $bindable() }: Props = $props();

  /** Speed (m/s) at the top of the colour ramp, as in FlowLayer. */
  const MAX_SPEED = 0.3;
  const legendStops = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => `${speedColour(t * MAX_SPEED, MAX_SPEED)} ${t * 100}%`)
    .join(', ');

  const css = getComputedStyle(document.documentElement);
  const waterColour = css.getPropertyValue('--water').trim();
  const waterEdge = css.getPropertyValue('--water-edge').trim();

  const toLngLat = (p: LatLon): [number, number] => [p.lon, p.lat];

  // The map keeps its own camera after this; a new scene doesn't move it.
  const initialCenter = untrack(() => toLngLat(sim.scene.origin));

  const water = $derived<GeoJSONSourceSpecification['data']>({
    type: 'FeatureCollection',
    features: sim.scene.waterBodies.map((wb) => ({
      type: 'Feature',
      properties: {},
      geometry: {
        type: 'Polygon',
        // GeoJSON rings are closed, the scene's are not.
        coordinates: wb.rings.map((r) => [...r, r[0]!].map(toLngLat)),
      },
    })),
  });

  const structures = $derived<GeoJSONSourceSpecification['data']>({
    type: 'FeatureCollection',
    features: sim.scene.structures.map((s, index) => {
      const isLock = s.kind === 'lock';
      const blocked = isLock ? !sim.lockOpen : s.blocksFlow;
      return {
        type: 'Feature',
        properties: { index, radius: isLock ? 7 : 4, colour: blocked ? '#c0392b' : '#555' },
        geometry: { type: 'Point', coordinates: toLngLat(s.position) },
      };
    }),
  });

  /** Index of the structure under the pointer. */
  let hoveredStructure = $state<number | null>(null);
  const structureTip = $derived.by(() => {
    const s = hoveredStructure === null ? undefined : sim.scene.structures[hoveredStructure];
    if (!s) return null;
    const state = s.kind === 'lock' ? (sim.lockOpen ? ' (open)' : ' (dicht)') : '';
    return { lnglat: toLngLat(s.position), text: `${s.name}${state}` };
  });
  const structureIndex = (e: MapLayerMouseEvent) =>
    e.features?.[0]?.properties['index'] as number | undefined;

  /** Metres per screen pixel at the map centre, updated on zoom. */
  let metresPerPixel = $state(1);
  function measure() {
    if (!map) return;
    const { clientWidth: w, clientHeight: h } = map.getContainer();
    const a = map.unproject([w / 2, h / 2]);
    metresPerPixel = a.distanceTo(map.unproject([w / 2 + 100, h / 2])) / 100;
  }

  // Once the map exists: keep it north-up (FlowLayer draws arrows for a north-up map) and zoom
  // to the Dannegracht, where the interesting flow is.
  let fitted = false;
  $effect(() => {
    if (!map || fitted) return;
    fitted = true;
    map.touchZoomRotate.disableRotation();
    map.keyboard.disableRotation();
    const pts = sim.scene.waterBodies
      .filter((w) => w.kind === 'dannegracht')
      .flatMap((w) => w.rings.flat());
    if (pts.length) {
      const lats = pts.map((p) => p.lat);
      const lons = pts.map((p) => p.lon);
      map.fitBounds(
        [
          [Math.min(...lons), Math.min(...lats)],
          [Math.max(...lons), Math.max(...lats)],
        ],
        { padding: 40, animate: false },
      );
    }
    measure();
  });

  function onMapClick(e: MapMouseEvent) {
    // Markers, popups and controls sit inside the map container, but aren't clicks on the map.
    const target = e.originalEvent.target as Element;
    if (target.closest('.maplibregl-marker, .maplibregl-popup, .maplibregl-ctrl')) return;
    sim.inspectAt({ lat: e.lngLat.lat, lon: e.lngLat.lng });
  }
</script>

<MapLibre
  class="map"
  center={initialCenter}
  zoom={15}
  maxZoom={18}
  maxPitch={0}
  dragRotate={false}
  touchPitch={false}
  autoloadGlobalCss={false}
  cursor={structureTip ? 'pointer' : undefined}
  bind:map
  onclick={onMapClick}
  onzoom={measure}
>
  <NavigationControl position="top-left" showCompass={false} />

  <RasterTileSource
    tiles={['https://tile.openstreetmap.org/{z}/{x}/{y}.png']}
    tileSize={256}
    maxzoom={19}
    attribution="© OpenStreetMap-bijdragers"
  >
    <RasterLayer
      paint={{ 'raster-opacity': 0.55 }}
      layout={{ visibility: showTiles ? 'visible' : 'none' }}
    />
  </RasterTileSource>

  <GeoJSONSource data={water}>
    <FillLayer paint={{ 'fill-color': waterColour, 'fill-opacity': 0.55 }} />
    <LineLayer paint={{ 'line-color': waterEdge, 'line-width': 1 }} />
  </GeoJSONSource>

  <GeoJSONSource data={structures}>
    <CircleLayer
      paint={{
        'circle-radius': ['get', 'radius'],
        'circle-color': ['get', 'colour'],
        'circle-opacity': 0.9,
        'circle-stroke-color': ['get', 'colour'],
        'circle-stroke-width': 2,
      }}
      onmousemove={(e) => (hoveredStructure = structureIndex(e) ?? null)}
      onmouseleave={() => (hoveredStructure = null)}
      onclick={(e) => {
        const s = sim.scene.structures[structureIndex(e) ?? -1];
        if (s?.kind === 'lock') sim.setLockOpen(!sim.lockOpen);
      }}
    />
  </GeoJSONSource>

  <!-- A canvas right above the map's layers, under the markers. -->
  <FlowOverlay
    field={sim.field}
    toLatLon={sim.unproject}
    toMetric={sim.project}
    {showArrows}
    {showParticles}
  />

  {#if structureTip}
    <Tooltip lnglat={structureTip.lnglat} open offset={10} lines={[structureTip.text]} />
  {/if}

  {#each sim.probes as probe (probe.id)}
    <Marker
      lnglat={toLngLat(probe.position)}
      draggable
      ondragend={(e) => {
        const ll = (e.target as MapLibreMarker).getLngLat();
        sim.moveProbe(probe.id, { lat: ll.lat, lon: ll.lng });
      }}
    >
      {#snippet content()}
        <div class="probe-marker" title={probe.name}>{probe.label ?? ''}</div>
      {/snippet}
    </Marker>
  {/each}

  {#each sim.boats as boat (boat.id)}
    <BoatMarker {boat} label={sim.boatNumbers.get(boat.id) ?? 0} {metresPerPixel} />
  {/each}

  <Popup
    lnglat={toLngLat(sim.inspect?.position ?? sim.scene.origin)}
    open={sim.inspect !== null}
    class="inspect-popup"
    maxWidth="260px"
    closeOnClick={false}
    onclose={() => sim.inspectAt(null)}
  >
    {#if sim.inspect}
      {@const { position: pos, sample } = sim.inspect}
      <div class="inspect">
        <div class="inspect__coord">{pos.lat.toFixed(6)}, {pos.lon.toFixed(6)}</div>
        {#if !sample}
          <div class="inspect__speed">…</div>
        {:else if !sample.wet}
          <div class="inspect__speed inspect__speed--dry">Geen water op dit punt</div>
        {:else}
          <div class="inspect__speed">{(sample.speedMs * 100).toFixed(1)} cm/s</div>
          <div class="inspect__detail">
            richting {compassLabel(sample.directionDeg)} ({sample.directionDeg.toFixed(0)}°)<br />
            {(sample.speedMs * 3.6).toFixed(2)} km/u · diepte {sample.depthM.toFixed(2)} m
          </div>
        {/if}
        <button class="inspect__add" type="button" onclick={() => sim.addProbeAtInspect()}>
          Als meetpunt volgen
        </button>
      </div>
    {/if}
  </Popup>

  <CustomControl position="bottom-left" group={false} class="flow-legend">
    <div class="flow-legend__title">Stroomsnelheid</div>
    <div class="flow-legend__bar" style:background="linear-gradient(to right, {legendStops})"></div>
    <div class="flow-legend__ticks">
      <span>0</span><span>{((MAX_SPEED * 100) / 2).toFixed(0)}</span><span
        >≥ {(MAX_SPEED * 100).toFixed(0)} cm/s</span
      >
    </div>
    <div class="flow-legend__note">Langere pijl = snellere stroming</div>
  </CustomControl>
</MapLibre>
