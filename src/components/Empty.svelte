<script lang="ts">
  import type { Snippet } from "svelte";
  import Illustration, { type IllustrationName } from "./Illustration.svelte";

  let {
    illustration,
    title,
    children,
  }: {
    illustration?: IllustrationName;
    title: string;
    children?: Snippet;
  } = $props();
</script>

<section>
  {#if illustration}<Illustration name={illustration} />{/if}
  <h2>{title}</h2>
  {@render children?.()}
</section>

<style>
  section {
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 0.75rem;
    max-width: 26rem;
    min-height: 55dvh;
    margin: 0 auto;
    padding: 2rem 1rem;
    color: var(--muted);
    text-align: center;
  }

  h2 {
    color: var(--ink);
  }
</style>
