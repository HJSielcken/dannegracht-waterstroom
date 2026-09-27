<!-- Water levels of the Vecht and the ARK, river currents and the lock. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import type { Simulation } from '$lib/simulation.svelte';
  import { getLevels } from './data.remote';
  import Slider from './Slider.svelte';

  let { sim }: { sim: Simulation } = $props();

  let fetching = $state(false);

  function setLevel(side: 'vechtNapM' | 'arkNapM', value: number) {
    sim.setLevels({ ...sim.levels, [side]: value }, 'Handmatig ingesteld.');
  }

  function setCurrent(side: 'vechtMs' | 'arkMs', cms: number) {
    sim.setCurrents({ ...sim.currents, [side]: cms / 100 });
  }

  const FETCHING = 'Live peilen ophalen…';

  async function fetchLive() {
    fetching = true;
    sim.levelsSource = FETCHING;
    try {
      const live = await getLevels();
      // Levels set by hand (or swapped) while waiting win over the answer.
      if (sim.levelsSource !== FETCHING) return;
      sim.setLevels(live.levels, `Bron: ${live.source} (${live.measuredAt}).`);
    } catch {
      if (sim.levelsSource === FETCHING)
        sim.levelsSource = 'Live peilen niet beschikbaar (server niet bereikbaar).';
    } finally {
      fetching = false;
    }
  }

  // Start with the live levels instead of the streefpeil.
  onMount(() => void fetchLive());

  const nap = (m: number) => `${m.toFixed(3)} m`;
  const cms = (ms: number) => `${(ms * 100).toFixed(1)} cm/s`;
</script>

<section class="card">
  <h2>Waterstanden <small>m NAP</small></h2>
  <Slider
    label="Vecht"
    value={sim.levels.vechtNapM}
    min={-0.8}
    max={0.2}
    step={0.005}
    display={nap(sim.levels.vechtNapM)}
    oninput={(v) => setLevel('vechtNapM', v)}
  />
  <Slider
    label="Amsterdam-Rijnkanaal"
    value={sim.levels.arkNapM}
    min={-0.8}
    max={0.2}
    step={0.005}
    display={nap(sim.levels.arkNapM)}
    oninput={(v) => setLevel('arkNapM', v)}
  />
  <div class="actions">
    <button type="button" onclick={fetchLive} disabled={fetching}>Live peilen ophalen</button>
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
  {#if sim.levelsSource}
    <p class="hint">{sim.levelsSource}</p>
  {/if}

  <h3>Stroming van de rivieren <small>+ = naar het noorden</small></h3>
  <Slider
    label="Vecht"
    value={sim.currents.vechtMs * 100}
    min={-10}
    max={15}
    step={0.5}
    display={cms(sim.currents.vechtMs)}
    oninput={(v) => setCurrent('vechtMs', v)}
  />
  <Slider
    label="Amsterdam-Rijnkanaal"
    value={sim.currents.arkMs * 100}
    min={-10}
    max={15}
    step={0.5}
    display={cms(sim.currents.arkMs)}
    oninput={(v) => setCurrent('arkMs', v)}
  />
  <p class="hint">
    Standaard Vecht 5 cm/s (circa 4 m³/s via de Weerdsluis) en ARK 2 cm/s (circa 13 m³/s inlaat bij
    Wijk bij Duurstede en Vreeswijk).
  </p>

  <h3>Schutsluis</h3>
  <label class="check">
    <input
      type="checkbox"
      checked={sim.lockOpen}
      onchange={(e) => sim.setLockOpen(e.currentTarget.checked)}
    />
    Open (aan de Vecht-kant van de gracht)
  </label>
  <p class="hint">
    Of de historische sluis open staat is onbekend. Ook te wisselen met de stip op de kaart.
  </p>
</section>
