<!-- One probe in the side panel: current speed and direction, and a history sparkline. -->
<script lang="ts">
  import { HISTORY, type HistoryPoint, type Reading } from '$lib/simulation.svelte';
  import type { Probe, Vec2 } from '$lib/types';
  import { compassLabel, formatDuration } from '$lib/ui/field';

  interface Props {
    probe: Probe;
    reading: Reading | undefined;
    /** Unit vector along the gracht, from the Vecht towards the ARK. */
    axis: Vec2;
    onfocus: () => void;
    onremove: () => void;
  }

  let { probe, reading, axis, onfocus, onremove }: Props = $props();

  /** History index under the mouse, or null when not hovering the sparkline. */
  let hover = $state<number | null>(null);
  let canvas: HTMLCanvasElement;

  const sample = $derived(reading?.sample);
  const along = $derived(sample ? sample.u * axis.x + sample.v * axis.y : 0);
  const sign = $derived(along > 0.002 ? 'ark' : along < -0.002 ? 'vecht' : 'still');

  // Snap to the newest point while the history does not yet span the full width.
  const history = $derived(reading?.history ?? []);
  const hoverIdx = $derived(hover === null ? null : Math.min(hover, history.length - 1));
  const hoverPoint = $derived(hoverIdx !== null && hoverIdx >= 0 ? history[hoverIdx] : undefined);

  let tip = $state<HTMLElement>();
  let tipLeft = $state(0);

  const cmsLabel = (speedMs: number) => {
    const cms = speedMs * 100;
    return `${cms.toFixed(cms < 10 ? 1 : 0)} cm/s`;
  };

  $effect(() => {
    // `reading` is replaced on every new sample, so this redraws then and on hover.
    void reading;
    drawSpark(canvas, history, hoverPoint ? hoverIdx : null);
  });

  $effect(() => {
    if (!hoverPoint || !tip || hoverIdx === null) return;
    const w = canvas.clientWidth;
    const x = (hoverIdx / (HISTORY - 1)) * w;
    const half = tip.offsetWidth / 2;
    tipLeft = Math.min(Math.max(x, half), w - half);
  });

  function onpointermove(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect();
    const idx = Math.round(((e.clientX - rect.left) / rect.width) * (HISTORY - 1));
    hover = Math.min(Math.max(idx, 0), HISTORY - 1);
  }

  /** Sparkline of the along-channel velocity; above the midline = towards the ARK. */
  function drawSpark(canvas: HTMLCanvasElement, points: HistoryPoint[], hover: number | null) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    // Match the backing store to the displayed size so the line stays crisp at any sidebar width.
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const values = points.map((p) => p.along);
    const styles = getComputedStyle(canvas);
    const muted = styles.getPropertyValue('--muted') || '#888';
    const accent = styles.getPropertyValue('--accent') || '#2b7bb9';
    const max = Math.max(0.01, ...values.map(Math.abs));
    const xAt = (i: number) => (i / (HISTORY - 1)) * w;
    const yAt = (val: number) => h / 2 - (val / max) * (h / 2 - 3);
    ctx.strokeStyle = muted;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    values.forEach((val, i) => {
      if (i === 0) ctx.moveTo(xAt(i), yAt(val));
      else ctx.lineTo(xAt(i), yAt(val));
    });
    ctx.stroke();
    if (hover === null || hover >= values.length) return;
    const x = xAt(hover);
    ctx.strokeStyle = muted;
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(x, yAt(values[hover]!), 3, 0, Math.PI * 2);
    ctx.fill();
  }
</script>

<article class="probe">
  <header>
    <span class="badge probe-marker" aria-hidden="true">{probe.label ?? ''}</span>
    <button class="name" type="button" onclick={onfocus}>{probe.name}</button>
    <button class="remove" type="button" aria-label="Verwijder meetpunt" onclick={onremove}
      >×</button
    >
  </header>
  <div class="body">
    <svg class="dial" viewBox="-20 -20 40 40" aria-hidden="true">
      <circle r="18" />
      <path
        class="needle"
        d="M0 12 L0 -12 M-5 -6 L0 -13 L5 -6"
        transform={sample?.wet ? `rotate(${sample.directionDeg.toFixed(1)})` : undefined}
        style:opacity={sample?.wet && sample.speedMs < 0.001 ? '0.2' : '1'}
      />
    </svg>
    <div class="values">
      {#if !sample}
        <div class="line"><span class="speed">–</span></div>
        <div class="dir">wacht op de simulatie…</div>
      {:else if !sample.wet}
        <div class="line"><span class="speed">op het land</span></div>
        <div class="dir">sleep het meetpunt naar het water</div>
      {:else}
        <div class="line">
          <span class="speed">{cmsLabel(sample.speedMs)}</span>
          <span class="axis" data-sign={sign}>
            {sign === 'still' ? 'vrijwel stil' : sign === 'ark' ? '→ naar ARK' : '← naar Vecht'}
          </span>
        </div>
        <div class="dir">
          naar {compassLabel(sample.directionDeg)} ({sample.directionDeg.toFixed(0)}°) · peil
          {sample.levelNapM.toFixed(3)} m NAP
        </div>
      {/if}
    </div>
  </div>
  <div class="chart">
    <canvas class="spark" bind:this={canvas} {onpointermove} onpointerleave={() => (hover = null)}
    ></canvas>
    {#if hoverPoint}
      <div class="tip" bind:this={tip} style:left="{tipLeft}px">
        {cmsLabel(hoverPoint.speedMs)}
        {Math.abs(hoverPoint.along) < 0.002 ? 'stil' : hoverPoint.along > 0 ? '→ ARK' : '← Vecht'} ·
        {hoverPoint.wallTime.toLocaleTimeString('nl-NL')} (sim {formatDuration(
          hoverPoint.simTimeS,
        )})
      </div>
    {/if}
  </div>
</article>

<style>
  .probe {
    padding: 10px 0 6px;
    border-top: 1px solid var(--border);
  }

  header {
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .badge {
    flex: none;
  }

  .name {
    min-width: 0;
    border: 0;
    padding: 0;
    background: none;
    font-size: 13px;
    font-weight: 600;
    text-align: left;
  }

  .name:hover {
    color: var(--accent);
  }

  .remove {
    margin-left: auto;
    border: 0;
    background: none;
    padding: 0 4px;
    color: var(--muted);
    font-size: 16px;
    line-height: 1;
  }

  .remove:hover {
    color: var(--text);
  }

  .body {
    display: flex;
    gap: 10px;
    align-items: center;
    margin-top: 4px;
  }

  .dial {
    width: 38px;
    height: 38px;
    flex: none;
  }

  .values {
    min-width: 0;
  }

  .line {
    display: flex;
    align-items: baseline;
    gap: 8px;
  }

  .dial circle {
    fill: none;
    stroke: var(--border);
    stroke-width: 1.5;
  }

  .needle {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-linejoin: round;
    transition: transform 0.3s;
  }

  .speed {
    font-size: 17px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .dir {
    font-size: 12px;
    color: var(--muted);
  }

  .axis {
    font-size: 12px;
    font-weight: 600;
    color: var(--muted);
  }

  .axis[data-sign='ark'] {
    color: var(--ark);
  }

  .axis[data-sign='vecht'] {
    color: var(--vecht);
  }

  .chart {
    position: relative;
    margin-top: 4px;
  }

  .spark {
    display: block;
    width: 100%;
    height: 34px;
    cursor: crosshair;
  }

  .tip {
    position: absolute;
    bottom: calc(100% + 2px);
    transform: translateX(-50%);
    padding: 2px 6px;
    border-radius: 4px;
    border: 1px solid var(--border);
    background: var(--panel);
    font-size: 12px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: none;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.2);
  }
</style>
