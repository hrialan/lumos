<script lang="ts">
  // The empty Photos screen, on the grid of the wall: a large drawing, smaller
  // ones, then what Lumos is for.
  import { formatRemainingInWords } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { mobileSystem } from "../lib/platform.ts";
  import Illustration from "./Illustration.svelte";
  import Mark from "./Mark.svelte";
  import Orb from "./Orb.svelte";
  import PrivacyNote from "./PrivacyNote.svelte";

  // Only checked on iOS: elsewhere the camera may keep a copy.
  const outOfGallery = mobileSystem() === "ios";

  const examples = [
    { name: "parking", label: "Parking" },
    { name: "locker", label: "Casier" },
    { name: "door-code", label: "Code d’entrée" },
  ] as const;
</script>

<div class="first">
  <div class="pictures">
    <p class="brand"><Mark />Lumos</p>
    <div class="orb"><Orb live /></div>
    <ul>
      {#each examples as { name, label } (name)}
        <li><Illustration {name} /><span>{label}</span></li>
      {/each}
    </ul>
  </div>
  <div class="text">
    <h2>Des photos qui s’effacent toutes seules</h2>
    <p>
      Parking, casier, code&nbsp;: prends la photo ici{outOfGallery
        ? ", pas dans ta galerie"
        : ""}. Elle s’efface après
      {formatRemainingInWords(library.quickDuration, 0)}, ou quand tu veux.
    </p>
    <PrivacyNote />
  </div>
</div>

<style>
  .first {
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
    width: min(100%, 30rem);
    margin: 0 auto;
  }

  .pictures {
    position: relative;
    display: flex;
    flex: 1 0 auto;
    flex-direction: column;
    justify-content: center;
    gap: var(--gap);
    padding: var(--gap) var(--gap) 0;
  }

  /* As square as the first photo of the wall, smaller on a short screen. */
  .orb {
    flex: 1 0 9rem;
    margin-top: 1.25rem; /* below the floating controls */
    height: 0; /* the drawing follows the free height */
    max-height: min(100vw, 30rem);
  }

  .brand {
    position: absolute;
    z-index: 1;
    top: 1.0625rem;
    left: 1rem;
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 44px;
    padding: 0 1rem 0 0.75rem;
    border-radius: 999px;
    background: var(--float);
    box-shadow: var(--float-shadow);
    color: var(--ink);
    font-family: var(--display);
    font-size: min(1.125rem, 6vw);
    font-weight: 700;
    letter-spacing: -0.02em;
    backdrop-filter: blur(20px) saturate(1.8);
  }

  ul {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--gap);
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: grid;
    gap: 0.4rem;
    font-size: 0.875rem;
    font-weight: 600;
    text-align: center;
  }

  li :global(svg) {
    border-radius: var(--radius);
  }

  .text {
    display: grid;
    gap: 0.5rem;
    padding: 1rem 1.25rem 0;
  }

  h2 {
    font-size: clamp(1.625rem, 8.2vw, 2rem);
    letter-spacing: -0.026em;
    line-height: 1.08;
    text-wrap: balance;
  }

  p {
    color: var(--muted);
    text-wrap: pretty;
  }

  @media (max-height: 45rem) {
    ul {
      --example-height: 4.5rem;
    }
  }

  /* No room beside the orb. */
  @media (max-height: 38rem) {
    .brand {
      display: none;
    }

    ul {
      --example-height: 3.25rem;
    }

    .text {
      gap: 0.25rem;
      padding-top: 0.75rem;
    }
  }

  /* Side by side: a computer, or a phone on its side. */
  @media (min-width: 40rem) {
    .first {
      flex-direction: row;
      align-items: stretch;
      width: 100%;
    }

    .pictures,
    .text {
      flex: 1 1 0;
      min-width: 0;
    }

    .orb {
      flex-basis: 8rem;
    }

    .text {
      align-content: center;
      justify-items: start;
      padding: 4rem 1.25rem 0 2rem;
    }

    .text > :global(a) {
      justify-self: start;
    }
  }
</style>
