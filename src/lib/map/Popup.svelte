<!-- Popup at `latlng` while it is set, with the children as its content. -->
<script lang="ts">
  import L from 'leaflet';
  import { onDestroy, type Snippet } from 'svelte';
  import { getMap } from './context';

  interface Props {
    latlng: L.LatLngExpression | null;
    options?: L.PopupOptions;
    /** The popup was closed on the map (close button, click elsewhere). */
    onclose?: () => void;
    children?: Snippet;
  }

  let { latlng, options = {}, onclose, children }: Props = $props();

  const map = getMap();
  let content: HTMLElement;
  // svelte-ignore state_referenced_locally
  const popup = L.popup(options);
  let closing = false;
  popup.on('remove', () => {
    if (!closing) onclose?.();
  });

  $effect(() => {
    if (latlng) {
      popup.setLatLng(latlng).setContent(content);
      if (!map.hasLayer(popup)) popup.openOn(map);
    } else if (map.hasLayer(popup)) {
      closing = true;
      map.closePopup(popup);
      closing = false;
    }
  });
  onDestroy(() => {
    closing = true;
    popup.remove();
  });
</script>

<div hidden>
  <div bind:this={content}>{@render children?.()}</div>
</div>
