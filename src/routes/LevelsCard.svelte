<!-- Water levels of the Vecht and the ARK, river currents and the lock. -->
<script lang="ts">
  import type { Simulation } from '$lib/simulation.svelte';
  import { getLevels } from './data.remote';

  let { sim }: { sim: Simulation } = $props();

  function setLevel(side: 'vechtNapM' | 'arkNapM', value: number) {
    sim.setLevels({ ...sim.levels, [side]: value }, 'Handmatig ingesteld.');
  }

  function setCurrent(side: 'vechtMs' | 'arkMs', cms: number) {
    sim.setCurrents({ ...sim.currents, [side]: cms / 100 });
  }

  async function fetchLive() {
    sim.levelsSource = 'Live peilen ophalen…';
    try {
      const live = await getLevels();
      sim.setLevels(live.levels, `Bron: ${live.source} (${live.measuredAt}).`);
    } catch {
      sim.levelsSource = 'Live peilen niet beschikbaar (server niet bereikbaar).';
    }
  }
</script>

<section class="card">
  <h2>Waterstanden <small>(m NAP)</small></h2>
  <label class="slider">
    <span>Vecht</span>
    <input
      type="range"
      min="-0.8"
      max="0.2"
      step="0.005"
      value={sim.levels.vechtNapM}
      oninput={(e) => setLevel('vechtNapM', e.currentTarget.valueAsNumber)}
    />
    <output>{sim.levels.vechtNapM.toFixed(3)}</output>
  </label>
  <label class="slider">
    <span>Amsterdam-Rijnkanaal</span>
    <input
      type="range"
      min="-0.8"
      max="0.2"
      step="0.005"
      value={sim.levels.arkNapM}
      oninput={(e) => setLevel('arkNapM', e.currentTarget.valueAsNumber)}
    />
    <output>{sim.levels.arkNapM.toFixed(3)}</output>
  </label>
  <div class="row">
    <button type="button" onclick={fetchLive}>Live peilen ophalen</button>
    <button
      type="button"
      onclick={() =>
        sim.setLevels(
          { vechtNapM: sim.levels.arkNapM, arkNapM: sim.levels.vechtNapM },
          'Omgedraaid.',
        )}
    >
      Omdraaien
    </button>
  </div>
  <p class="hint">{sim.levelsSource}</p>
  <h3>Stroming van de rivieren <small>(cm/s, + = naar het noorden)</small></h3>
  <label class="slider">
    <span>Vecht</span>
    <input
      type="range"
      min="-10"
      max="15"
      step="0.5"
      value={sim.currents.vechtMs * 100}
      oninput={(e) => setCurrent('vechtMs', e.currentTarget.valueAsNumber)}
    />
    <output>{(sim.currents.vechtMs * 100).toFixed(1)}</output>
  </label>
  <label class="slider">
    <span>Amsterdam-Rijnkanaal</span>
    <input
      type="range"
      min="-10"
      max="15"
      step="0.5"
      value={sim.currents.arkMs * 100}
      oninput={(e) => setCurrent('arkMs', e.currentTarget.valueAsNumber)}
    />
    <output>{(sim.currents.arkMs * 100).toFixed(1)}</output>
  </label>
  <p class="hint">
    Beide stromen naar het noorden. Standaard: Vecht 5 cm/s (circa 4 m³/s via de Weerdsluis), ARK 2
    cm/s (circa 13 m³/s inlaat bij Wijk bij Duurstede en Vreeswijk).
  </p>
  <label class="check">
    <input
      type="checkbox"
      checked={sim.lockOpen}
      onchange={(e) => sim.setLockOpen(e.currentTarget.checked)}
    /> Schutsluis bij de Vecht staat open
  </label>
  <p class="hint">
    Status van de historische sluis is onbekend; klik ook op de rode/grijze stip op de kaart.
  </p>
</section>
