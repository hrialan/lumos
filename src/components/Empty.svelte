<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    image,
    title,
    children,
  }: { image?: string; title: string; children?: Snippet } = $props();
</script>

<section>
  {#if image}<img src={image} alt="" width="220" height="170" />{/if}
  <h2>{title}</h2>
  {@render children?.()}
</section>

<style>
  section {
    display: grid;
    justify-items: center;
    gap: 0.75rem;
    padding: 2rem 1rem;
    color: var(--muted);
    text-align: center;
  }

  h2 {
    color: var(--ink);
  }
</style>
