<!-- Virtual boats to launch, the live AIS status and the list of boats on the map. -->
<script lang="ts">
  import { VIRTUAL_BOAT_PRESETS, type VirtualBoatPresetId } from '$lib/boats/virtual';
  import type { Simulation } from '$lib/simulation.svelte';

  let { sim, aisStatus }: { sim: Simulation; aisStatus: string } = $props();

  let preset = $state<VirtualBoatPresetId>('sloep');
  let route = $state('ark:forward');
  let speedMs = $state(VIRTUAL_BOAT_PRESETS.sloep.defaultSpeedMs);

  const sorted = $derived(
    [...sim.boats].sort(
      (x, y) => (sim.boatNumbers.get(x.id) ?? 0) - (sim.boatNumbers.get(y.id) ?? 0),
    ),
  );
</script>

<section class="card">
  <h2>Boten</h2>
  <div class="row">
    <select
      bind:value={preset}
      onchange={() => (speedMs = VIRTUAL_BOAT_PRESETS[preset].defaultSpeedMs)}
    >
      {#each Object.values(VIRTUAL_BOAT_PRESETS) as p (p.id)}
        <option value={p.id}>{p.label} ({p.lengthM} m)</option>
      {/each}
    </select>
    <select bind:value={route}>
      <option value="ark:forward">ARK noord → zuid</option>
      <option value="ark:reverse">ARK zuid → noord</option>
      <option value="danne:forward">Dannegracht: Vecht → ARK</option>
      <option value="danne:reverse">Dannegracht: ARK → Vecht</option>
    </select>
  </div>
  <label class="slider">
    <span>Snelheid</span>
    <input type="range" min="0.5" max="4" step="0.1" bind:value={speedMs} />
    <output>{(speedMs * 3.6).toFixed(1)} km/u</output>
  </label>
  <div class="row">
    <button type="button" onclick={() => sim.launchBoat(preset, route, speedMs)}>Laat varen</button>
    <button type="button" onclick={() => sim.clearBoats()}>Wis boten</button>
  </div>
  <p class="hint">{aisStatus}</p>
  <ul class="boats">
    {#each sorted as b (b.id)}
      <li>
        <span class="boat-badge boat-badge--{b.source}">{sim.boatNumbers.get(b.id)}</span>
        <span class="boats__name">{b.source === 'ais' ? 'AIS' : 'virtueel'} · {b.name ?? b.id}</span
        >
        <span>
          {(b.massKg / 1000).toFixed(1)} t · {b.displacementM3.toFixed(1)} m³ · {(
            b.speedMs * 3.6
          ).toFixed(1)} km/u
        </span>
      </li>
    {/each}
  </ul>
</section>
