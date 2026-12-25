<script lang="ts">
  import BackLink from "./BackLink.svelte";
  import Icon from "./Icon.svelte";

  let {
    title,
    back,
  }: {
    title: string;
    /** For a secondary screen: replaces the help and settings buttons. */
    back?: { href: string; label: string };
  } = $props();
</script>

<header class={{ secondary: back }}>
  {#if back}<BackLink {...back} />{/if}
  <h1>{title}</h1>
  {#if !back}
    <a class="icon-button" href="#/help" aria-label="Aide">
      <Icon name="help" />
    </a>
    <a class="icon-button" href="#/settings" aria-label="Réglages">
      <Icon name="settings" />
    </a>
  {/if}
</header>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .secondary {
    gap: 0.75rem;
  }

  h1 {
    margin-right: auto;
  }

  header:not(.secondary) h1 {
    font-size: 2.125rem;
  }
</style>
