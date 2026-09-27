<!--
  Drag handle for the sidebar width. The width lives in the `--sidebar-width` custom property
  on the document root and is remembered across visits.
-->
<script lang="ts">
  let { onresize }: { onresize: () => void } = $props();

  const STORAGE_KEY = 'sidebar-width';
  const MIN_WIDTH = 260;
  const MAX_FRACTION = 0.7;
  const KEY_STEP = 20;

  const root = document.documentElement;
  const clamp = (w: number) =>
    Math.round(Math.min(Math.max(w, MIN_WIDTH), window.innerWidth * MAX_FRACTION));
  const current = () => parseFloat(getComputedStyle(root).getPropertyValue('--sidebar-width'));

  function apply(w: number) {
    root.style.setProperty('--sidebar-width', `${clamp(w)}px`);
    onresize();
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, String(current()));
    } catch {
      // Storage blocked; the width just isn't remembered.
    }
  }

  function restore() {
    let saved = 0;
    try {
      saved = Number(localStorage.getItem(STORAGE_KEY));
    } catch {
      // Storage blocked.
    }
    if (saved > 0) apply(saved);
  }
  restore();

  let dragging = $state(false);

  function onpointerdown(e: PointerEvent & { currentTarget: HTMLElement }) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragging = true;
  }

  function onpointermove(e: PointerEvent) {
    if (dragging) apply(e.clientX);
  }

  function stop() {
    if (!dragging) return;
    dragging = false;
    save();
  }

  function ondblclick() {
    root.style.removeProperty('--sidebar-width');
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Storage blocked.
    }
    onresize();
  }

  function onkeydown(e: KeyboardEvent) {
    const step = e.key === 'ArrowLeft' ? -KEY_STEP : e.key === 'ArrowRight' ? KEY_STEP : 0;
    if (!step) return;
    e.preventDefault();
    apply(current() + step);
    save();
  }

  $effect(() => {
    document.body.classList.toggle('resizing', dragging);
  });
</script>

<svelte:window
  onresize={() => {
    if (root.style.getPropertyValue('--sidebar-width')) apply(current());
  }}
/>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<div
  class="resizer"
  role="separator"
  aria-orientation="vertical"
  aria-label="Breedte zijbalk aanpassen"
  tabindex="0"
  {onpointerdown}
  {onpointermove}
  onpointerup={stop}
  onpointercancel={stop}
  {ondblclick}
  {onkeydown}
></div>
