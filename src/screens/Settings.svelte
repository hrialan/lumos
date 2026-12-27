<script lang="ts">
  import DurationSwitch from "../components/DurationSwitch.svelte";
  import Group from "../components/Group.svelte";
  import Icon, { type IconName } from "../components/Icon.svelte";
  import PrivacyNote from "../components/PrivacyNote.svelte";
  import ScreenHeader from "../components/ScreenHeader.svelte";
  import { library } from "../lib/library.svelte.ts";
  import { introSteps } from "../lib/platform.ts";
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
    <Group title="Confidentialité"><PrivacyNote look="block" /></Group>
    <Group
      title="Durée des photos rapides"
      note="Pour les prochaines photos. Celles que tu as déjà gardent leur date d’effacement."
    >
      <div class="durations">
        <DurationSwitch
          label="Durée des photos rapides"
          value={library.quickDuration}
          onselect={(duration) => library.setQuickDuration(duration)}
        />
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
    margin-top: 0.5rem;
  }

  .durations {
    --switch: var(--paper);
    margin: 0.75rem;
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
    background: var(--paper);
  }

  p {
    color: var(--muted);
    font-size: 0.875rem;
    text-align: center;
  }
</style>
