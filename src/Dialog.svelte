<script lang="ts">
  import { onMount, type Snippet } from 'svelte';
  import { X } from '@lucide/svelte';
  let { heading, close, children }: { heading: string; close: () => void; children: Snippet } =
    $props();
  let node: HTMLDialogElement;
  onMount(() => {
    const previous = document.activeElement;
    node.showModal();
    node.querySelector<HTMLElement>('[data-focus]')?.focus();
    return () => {
      node.close();
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  });
</script>

<dialog
  bind:this={node}
  aria-labelledby="dialog-title"
  oncancel={(e) => {
    e.preventDefault();
    close();
  }}
>
  <div class="dialog-title">
    <h2 id="dialog-title">{heading}</h2>
    <button type="button" aria-label="Close" class="icon" onclick={close}><X /></button>
  </div>
  {@render children()}
</dialog>
