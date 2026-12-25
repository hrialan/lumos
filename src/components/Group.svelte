<script lang="ts">
  import type { Snippet } from "svelte";

  let {
    title,
    note,
    children,
  }: { title: string; note?: string; children: Snippet } = $props();

  const titleId = $props.id();
</script>

<section aria-labelledby={titleId}>
  <h2 id={titleId}>{title}</h2>
  <div>{@render children()}</div>
  {#if note}<p>{note}</p>{/if}
</section>

<style>
  section {
    display: grid;
    gap: 0.5rem;
  }

  h2,
  p {
    padding: 0 1rem;
    color: var(--muted);
  }

  h2 {
    font-size: 0.9375rem;
    font-weight: 600;
  }

  p {
    font-size: 0.875rem;
  }

  div {
    overflow: hidden;
    border-radius: var(--radius-group);
    background: var(--surface);
  }
</style>
