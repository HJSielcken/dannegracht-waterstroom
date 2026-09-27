<!-- The map: water, structures, flow field, probes, boats and the point inspector. -->
<script lang="ts">
  import L from 'leaflet';
  import CircleMarker from '$lib/map/CircleMarker.svelte';
  import Control from '$lib/map/Control.svelte';
  import FlowOverlay from '$lib/map/FlowOverlay.svelte';
  import LeafletMap from '$lib/map/LeafletMap.svelte';
  import Marker from '$lib/map/Marker.svelte';
  import Polygon from '$lib/map/Polygon.svelte';
  import Popup from '$lib/map/Popup.svelte';
  import TileLayer from '$lib/map/TileLayer.svelte';
  import type { Simulation } from '$lib/simulation.svelte';
  import { compassLabel, speedColour } from '$lib/ui/field';
  import BoatMarker from './BoatMarker.svelte';

  interface Props {
    sim: Simulation;
    showArrows: boolean;
    showParticles: boolean;
    showTiles: boolean;
    map?: L.Map;
  }

  let { sim, showArrows, showParticles, showTiles, map = $bindable() }: Props = $props();

  /** Speed (m/s) at the top of the colour ramp, as in FlowLayer. */
  const MAX_SPEED = 0.3;
  const legendStops = [0, 0.25, 0.5, 0.75, 1]
    .map((t) => `${speedColour(t * MAX_SPEED, MAX_SPEED)} ${t * 100}%`)
    .join(', ');

  const css = getComputedStyle(document.documentElement);
  const waterStyle: L.PolylineOptions = {
    color: css.getPropertyValue('--water-edge').trim(),
    fillColor: css.getPropertyValue('--water').trim(),
    fillOpacity: 0.55,
    weight: 1,
    interactive: false,
  };

  /** Metres per screen pixel at the map centre, updated on zoom. */
  let metresPerPixel = $state(1);
  function measure() {
    if (!map) return;
    const c = map.getCenter();
    const p = map.latLngToContainerPoint(c);
    metresPerPixel = c.distanceTo(map.containerPointToLatLng([p.x + 100, p.y])) / 100;
  }

  // Zoom to the Dannegracht, where the interesting flow is (once, for the first scene).
  let fitted = false;
  $effect(() => {
    if (!map || fitted) return;
    fitted = true;
    const gracht = sim.scene.waterBodies.filter((w) => w.kind === 'dannegracht');
    const pts = gracht.flatMap((w) =>
      w.rings.flat().map((p) => [p.lat, p.lon] as [number, number]),
    );
    if (pts.length) map.fitBounds(L.latLngBounds(pts), { padding: [40, 40] });
    measure();
    map.on('zoomend', measure);
  });

  const inspectLatLng = $derived(
    sim.inspect ? ([sim.inspect.position.lat, sim.inspect.position.lon] as [number, number]) : null,
  );
</script>

<LeafletMap
  class="map"
  center={[sim.scene.origin.lat, sim.scene.origin.lon]}
  zoom={16}
  options={{ zoomControl: true, preferCanvas: true }}
  bind:map
  onclick={(e) => sim.inspectAt({ lat: e.latlng.lat, lon: e.latlng.lng })}
>
  {#if showTiles}
    <TileLayer
      url={'https://tile.openstreetmap.org/{z}/{x}/{y}.png'}
      options={{ maxZoom: 19, opacity: 0.55, attribution: '© OpenStreetMap-bijdragers' }}
    />
  {/if}

  <!-- Before the scene, so its canvas lies under the water polygons as it always has. -->
  <FlowOverlay
    field={sim.field}
    toLatLon={sim.unproject}
    toMetric={sim.project}
    {showArrows}
    {showParticles}
  />

  <!-- Keyed, so a new scene is drawn in the same order: water, then structures. -->
  {#key sim.scene}
    {#each sim.scene.waterBodies as wb, i (i)}
      <Polygon
        latlngs={wb.rings.map((r) => r.map((p) => [p.lat, p.lon] as [number, number]))}
        options={waterStyle}
      />
    {/each}
    {#each sim.scene.structures as s, i (i)}
      {@const isLock = s.kind === 'lock'}
      {@const blocked = isLock ? !sim.lockOpen : s.blocksFlow}
      <CircleMarker
        latlng={[s.position.lat, s.position.lon]}
        options={{
          radius: isLock ? 7 : 4,
          color: blocked ? '#c0392b' : '#555',
          fillOpacity: 0.9,
          weight: 2,
        }}
        tooltip={`${s.name}${isLock ? (sim.lockOpen ? ' (open)' : ' (dicht)') : ''}`}
        onclick={() => {
          if (isLock) sim.setLockOpen(!sim.lockOpen);
        }}
      />
    {/each}
  {/key}

  {#each sim.probes as probe (probe.id)}
    <Marker
      latlng={[probe.position.lat, probe.position.lon]}
      html={`<div class="probe-marker">${probe.label ?? ''}</div>`}
      size={22}
      options={{ draggable: true, title: probe.name }}
      ondragend={(ll) => sim.moveProbe(probe.id, { lat: ll.lat, lon: ll.lng })}
    />
  {/each}

  {#each sim.boats as boat (boat.id)}
    <BoatMarker {boat} label={sim.boatNumbers.get(boat.id) ?? 0} {metresPerPixel} />
  {/each}

  <Popup
    latlng={inspectLatLng}
    options={{ className: 'inspect-popup', autoPan: false, maxWidth: 260 }}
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

  <Control position="bottomleft" class="flow-legend">
    <div class="flow-legend__title">Stroomsnelheid</div>
    <div class="flow-legend__bar" style:background="linear-gradient(to right, {legendStops})"></div>
    <div class="flow-legend__ticks">
      <span>0</span><span>{((MAX_SPEED * 100) / 2).toFixed(0)}</span><span
        >≥ {(MAX_SPEED * 100).toFixed(0)} cm/s</span
      >
    </div>
    <div class="flow-legend__note">Langere pijl = snellere stroming</div>
  </Control>
</LeafletMap>
