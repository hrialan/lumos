<script lang="ts" module>
  import { deviceName } from "../lib/platform.ts";

  export const privacyStatement = `Tes photos restent sur cet ${deviceName}`;
</script>

<script lang="ts">
  import Icon from "./Icon.svelte";

  let {
    look = "line",
  }: {
    /** "block" adds an explanation. */
    look?: "line" | "block";
  } = $props();
</script>

{#if look === "block"}
  <div class="block">
    <strong><Icon name="lock" />{privacyStatement}</strong>
    <p>
      Lumos ne les envoie nulle part, tes notes non plus. Elles n’en sortent que
      si tu les partages.
    </p>
  </div>
{:else}
  <a href="#/help"><Icon name="lock" />{privacyStatement}</a>
{/if}

<style>
  .block {
    display: grid;
    gap: 0.3rem;
    padding: 1rem 1.125rem;
  }

  .block strong {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.0625rem;
  }

  a {
    --icon-size: 1.1rem;
    --icon-stroke: 2.2;
    display: flex;
    align-items: center;
    justify-self: center;
    gap: 0.4rem;
    min-height: 44px;
    color: var(--ink);
    font-size: 0.9375rem;
    font-weight: 600;
    text-decoration: none;
  }
</style>
