<script lang="ts">
  import Group from "../components/Group.svelte";
  import Icon, { type IconName } from "../components/Icon.svelte";
  import PrivacyNote from "../components/PrivacyNote.svelte";
  import ScreenHeader from "../components/ScreenHeader.svelte";
  import { library } from "../lib/library.svelte.ts";
  import { introSteps } from "../lib/platform.ts";
  import { QUICK_DURATIONS } from "../lib/retention.ts";

  // bind:group needs a property to read and write.
  const choice = {
    get duration() {
      return library.quickDuration;
    },
    set duration(duration) {
      void library.setQuickDuration(duration);
    },
  };
</script>

{#snippet row(icon: IconName, label: string, href: string)}
  <a {href}>
    <span class="tile"><Icon name={icon} /></span>
    {label}
    <Icon name="next" />
  </a>
{/snippet}

<main class="screen">
  <ScreenHeader
    title="Réglages"
    back={{ href: "#/", label: "Retour aux photos" }}
  />
  <div class="groups">
    <Group title="Confidentialité"><PrivacyNote detailed /></Group>
    <Group
      title="Durée des photos rapides"
      note="Pour les prochaines photos. Celles déjà prises gardent leur date."
    >
      <div
        class="durations"
        role="radiogroup"
        aria-label="Durée des photos rapides"
      >
        {#each QUICK_DURATIONS as { label, ms } (ms)}
          <label>
            <input
              type="radio"
              name="duration"
              aria-label={label}
              value={ms}
              bind:group={choice.duration}
            />
            {label.replace("heure", "h")}
          </label>
        {/each}
      </div>
    </Group>
    <Group title="Aide">
      {@render row("help", "Comment marche Lumos", "#/help")}
      {#if introSteps().includes("install")}
        {@render row(
          "install",
          "Installer sur l’écran d’accueil",
          "#/intro/install",
        )}
      {/if}
    </Group>
    <p>Lumos, version {__LUMOS_VERSION__}</p>
  </div>
</main>

<style>
  .groups {
    display: grid;
    gap: 1.6rem;
    width: min(100%, 40rem);
    margin-top: 0.5rem;
  }

  .durations {
    --selected: #fff;
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    margin: 0.75rem;
    padding: 3px;
    border-radius: 0.875rem;
    background: var(--fill);
  }

  @media (prefers-color-scheme: dark) {
    .durations {
      --selected: #48484a;
    }
  }

  .durations label {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 44px;
    border-radius: 0.7rem;
    font-size: clamp(0.8125rem, 3.8vw, 0.9375rem);
    text-align: center;
    cursor: pointer;
  }

  .durations input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }

  .durations label:has(:checked) {
    background: var(--selected);
    box-shadow: 0 1px 4px rgb(0 0 0 / 16%);
    font-weight: 600;
  }

  .durations label:has(:focus-visible) {
    outline: 3px solid var(--accent-text);
  }

  a {
    display: flex;
    align-items: center;
    gap: 0.875rem;
    min-height: 3.6rem;
    padding: 0.5rem 1rem;
    color: inherit;
    text-decoration: none;
  }

  a:focus-visible {
    outline-offset: -3px;
  }

  a + a {
    border-top: 1px solid var(--edge);
  }

  a > :global(svg) {
    --icon-size: 1rem;
    --icon-stroke: 2.4;
    margin-left: auto;
    color: var(--muted);
  }

  .tile {
    --icon-size: 1.25rem;
    --icon-stroke: 1.9;
    display: grid;
    flex: none;
    place-items: center;
    width: 2.125rem;
    height: 2.125rem;
    border-radius: 0.6rem;
    background: var(--fill);
  }

  p {
    color: var(--muted);
    font-size: 0.875rem;
    text-align: center;
  }
</style>
