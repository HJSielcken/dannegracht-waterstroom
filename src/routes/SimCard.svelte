<!-- Pause/start, what the map shows, and the time acceleration. -->
<script lang="ts">
  import type { Simulation } from '$lib/simulation.svelte';
  import Slider from './Slider.svelte';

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
  <div class="actions">
    <button type="button" class="primary" onclick={() => sim.toggleRunning()}>
      {sim.running ? 'Pauze' : 'Start'}
    </button>
  </div>
  <p class="hint">{sim.simTimeLabel}</p>
  <Slider
    label="Tijdversnelling"
    value={sim.config.timeScale}
    min={1}
    max={20}
    step={1}
    display={`${sim.config.timeScale}×`}
    oninput={(v) => sim.setTimeScale(v)}
  />
  <h3>Op de kaart</h3>
  <div class="checks">
    <label class="check"><input type="checkbox" bind:checked={showArrows} /> Pijlen</label>
    <label class="check"><input type="checkbox" bind:checked={showParticles} /> Deeltjes</label>
    <label class="check"><input type="checkbox" bind:checked={showTiles} /> Achtergrondkaart</label>
  </div>
</section>
