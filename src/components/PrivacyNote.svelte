<script lang="ts" module>
  import { deviceName } from "../lib/platform.ts";

  export const privacyStatement = `Uniquement sur cet ${deviceName}`;
</script>

<script lang="ts">
  import Feature from "./Feature.svelte";
  import Icon from "./Icon.svelte";

  let { detailed = false }: { detailed?: boolean } = $props();
</script>

{#if detailed}
  <div class="detailed">
    <Feature
      icon="lock"
      tone="padlock"
      title={privacyStatement}
      text="Tes photos et tes notes restent ici, sauf si tu les partages toi-même. Lumos n’a ni serveur, ni compte, ni suivi."
    />
  </div>
{:else}
  <a href="#/help"><Icon name="lock" />{privacyStatement}</a>
{/if}

<style>
  .detailed {
    padding: 1.1rem 1rem;
  }

  a {
    --icon-size: 1rem;
    --icon-stroke: 2.2;
    display: flex;
    align-items: center;
    justify-self: center;
    gap: 0.4rem;
    min-height: 44px;
    color: var(--privacy);
    font-size: 0.875rem;
    font-weight: 600;
    text-decoration: none;
  }
</style>
