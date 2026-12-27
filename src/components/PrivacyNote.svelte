<script lang="ts" module>
  import { deviceName } from "../lib/platform.ts";

  export const privacyStatement = `Tes photos restent sur cet ${deviceName}`;
</script>

<script lang="ts">
  import Icon from "./Icon.svelte";

  let {
    look = "line",
  }: {
    /** "photo" is written on top of a photo, "block" adds an explanation. */
    look?: "line" | "photo" | "block";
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
{:else if look === "photo"}
  <div class="photo">
    <a href="#/help"><Icon name="lock" /><span>{privacyStatement}</span></a>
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

  /* The gradient is sized with the text, readable on a white photo. */
  .photo {
    position: absolute;
    z-index: 1;
    inset: var(--gap) var(--gap) auto;
    border-radius: var(--radius-card) var(--radius-card) 0 0;
    padding: 0.6rem calc(0.75rem + 160px) 3rem 1.25rem; /* beside the header */
    background: linear-gradient(
      rgb(var(--shade) / 62%),
      rgb(var(--shade) / 58%) calc(100% - 2.75rem),
      transparent
    );
    pointer-events: none; /* the photo below stays reachable */
  }

  .photo a {
    gap: 0.5rem;
    justify-self: start;
    width: fit-content;
    color: #fff;
    font-size: min(0.875rem, 4.4vw);
    line-height: 1.25;
    text-wrap: balance;
    pointer-events: auto;
  }

  /* The first photo then takes the left half, the actions are on the right. */
  @media (min-width: 40rem) {
    .photo {
      right: calc(50% + var(--gap) / 2);
      padding-right: 1rem;
    }
  }

  .photo a:focus-visible {
    outline-color: #fff;
  }
</style>
