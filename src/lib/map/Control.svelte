<!-- Map control (a box in a corner of the map) with the children as its content. -->
<script lang="ts">
  import L from 'leaflet';
  import { onDestroy, type Snippet } from 'svelte';
  import { getMap } from './context';

  interface Props {
    position?: L.ControlPosition;
    class?: string;
    children?: Snippet;
  }

  let { position = 'topright', class: className = '', children }: Props = $props();

  let content: HTMLElement;
  const map = getMap();
  // svelte-ignore state_referenced_locally
  const control = new L.Control({ position });
  control.onAdd = () => {
    L.DomEvent.disableClickPropagation(content);
    return content;
  };

  function mount(node: HTMLElement) {
    content = node;
    control.addTo(map);
  }
  onDestroy(() => control.remove());
</script>

<div hidden>
  <div class={className} {@attach mount}>{@render children?.()}</div>
</div>
