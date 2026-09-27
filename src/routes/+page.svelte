<script lang="ts">
  import type L from 'leaflet';
  import { onMount } from 'svelte';
  import { Simulation } from '$lib/simulation.svelte';
  import BoatsCard from './BoatsCard.svelte';
  import { getAis } from './data.remote';
  import LevelsCard from './LevelsCard.svelte';
  import ProbeRow from './ProbeRow.svelte';
  import SidebarResizer from './SidebarResizer.svelte';
  import SimCard from './SimCard.svelte';
  import SimMap from './SimMap.svelte';

  const sim = new Simulation();
  let map = $state.raw<L.Map>();
  let showArrows = $state(true);
  let showParticles = $state(true);
  let showTiles = $state(true);

  onMount(() => {
    void sim.start();
    return () => sim.destroy();
  });

  // Live AIS: the server streams the current boats about once a second.
  const ais = getAis();
  $effect(() => {
    if (ais.current) sim.setAisBoats(ais.current);
  });
  const aisStatus = $derived.by(() => {
    const snapshot = ais.current;
    if (ais.error) return 'Live AIS niet beschikbaar.';
    if (!snapshot) return 'Verbinden met live AIS…';
    if (snapshot.upstream === 'disabled')
      return 'Live AIS staat uit (geen AISSTREAM_API_KEY, zie README).';
    if (!ais.connected || snapshot.upstream === 'reconnecting')
      return 'Live AIS: opnieuw verbinden…';
    return snapshot.upstream === 'open' ? 'Live AIS verbonden.' : 'Verbinden met live AIS…';
  });
</script>

<div class="app">
  <aside class="sidebar">
    <header class="sidebar__head">
      <h1>Dannegracht</h1>
      <p class="sub">Waterstroom tussen de Vecht en het Amsterdam-Rijnkanaal</p>
      <p class="status">{sim.status}</p>
    </header>

    <section class="card">
      <h2>Meetpunten</h2>
      <p class="hint">
        Klik op een punt op de kaart om daar de watersnelheid te zien; volg het eventueel als
        meetpunt.
      </p>
      <div class="probes">
        {#each sim.probes as probe (probe.id)}
          <ProbeRow
            {probe}
            reading={sim.readings[probe.id]}
            axis={sim.axis}
            onfocus={() => map?.panTo([probe.position.lat, probe.position.lon])}
            onremove={() => sim.removeProbe(probe.id)}
          />
        {/each}
      </div>
    </section>

    <LevelsCard {sim} />
    <BoatsCard {sim} {aisStatus} />
    <SimCard {sim} bind:showArrows bind:showParticles bind:showTiles />

    <footer class="hint">
      Schematisch model (2D ondiepwatervergelijkingen). Uitkomsten zijn indicatief. Kaartdata ©
      <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-bijdragers.
    </footer>
  </aside>
  <SidebarResizer onresize={() => map?.invalidateSize()} />
  <SimMap {sim} {showArrows} {showParticles} {showTiles} bind:map />
</div>
