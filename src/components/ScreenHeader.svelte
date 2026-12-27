<script lang="ts">
  // The header of a secondary screen.
  import BackLink from "./BackLink.svelte";

  let {
    title,
    back,
  }: { title: string; back: { href: string; label: string } } = $props();
</script>

<header>
  <BackLink {...back} />
  <h1>{title}</h1>
</header>

<style>
  header {
    display: grid;
    gap: 0.75rem;
  }

  h1 {
    font-size: 2.125rem;
  }
</style>
