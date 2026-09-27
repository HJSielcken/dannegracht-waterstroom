<!-- Pause/start, what the map shows, and the time acceleration. -->
<script lang="ts">
  import type { Simulation } from '$lib/simulation.svelte';

  interface Props {
    sim: Simulation;
    showArrows: boolean;
    showParticles: boolean;
    showTiles: boolean;
  }

  let {
    sim,
    showArrows = $bindable(),
    showParticles = $bindable(),
    showTiles = $bindable(),
  }: Props = $props();
</script>

<section class="card">
  <h2>Simulatie</h2>
  <div class="row">
    <button type="button" onclick={() => sim.toggleRunning()}>
      {sim.running ? 'Pauze' : 'Start'}
    </button>
    <label class="check"><input type="checkbox" bind:checked={showArrows} /> pijlen</label>
    <label class="check"><input type="checkbox" bind:checked={showParticles} /> deeltjes</label>
    <label class="check"><input type="checkbox" bind:checked={showTiles} /> achtergrondkaart</label>
  </div>
  <label class="slider">
    <span>Tijdversnelling</span>
    <input
      type="range"
      min="1"
      max="20"
      step="1"
      value={sim.config.timeScale}
      oninput={(e) => sim.setTimeScale(e.currentTarget.valueAsNumber)}
    />
    <output>{sim.config.timeScale}×</output>
  </label>
  <p class="hint">{sim.simTimeLabel}</p>
</section>
