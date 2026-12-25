<script lang="ts">
  import Feature from "../components/Feature.svelte";
  import Icon, { type IconName } from "../components/Icon.svelte";
  import Illustration from "../components/Illustration.svelte";
  import { privacyStatement } from "../components/PrivacyNote.svelte";
  import { library } from "../lib/library.svelte.ts";
  import { deviceName, introSteps, mobileSystem } from "../lib/platform.ts";
  import { router } from "../lib/router.svelte.ts";

  let { step }: { step: string } = $props();

  const steps = introSteps();
  const ios = mobileSystem() === "ios";
  /** An unknown step, or one meant for another device, shows the first. */
  const index = $derived(
    Math.max(
      0,
      steps.findIndex((name) => name === step),
    ),
  );
  const current = $derived(steps[index]);
  const last = $derived(index === steps.length - 1);

  // The address names the step, so that a reload comes back to it.
  $effect(() => {
    if (step !== current) router.replace(`#/intro/${current}`);
  });

  async function advance() {
    if (!last) return router.replace(`#/intro/${steps[index + 1]}`);
    await library.completeIntro();
    router.replace("#/");
  }
</script>

{#snippet instruction(icon: IconName, title: string, text: string)}
  <li>
    <span class="tile"><Icon name={icon} /></span>
    <span>
      <strong>{title}</strong>
      <span class="muted small">{text}</span>
    </span>
  </li>
{/snippet}

<main>
  {#if current === "concept"}
    <div class="hero"><Illustration name="concept" /></div>
    <div class="text">
      <h1>Des photos qui s’effacent toutes seules</h1>
      <p class="muted">
        Une place de parking, un code, un état des lieux : photographie-les avec
        Lumos. Elles disparaissent à la date prévue et ta galerie reste propre.
      </p>
    </div>
  {:else if current === "privacy"}
    <div class="hero private"><Illustration name="privacy" /></div>
    <div class="text">
      <h1>Tes photos restent sur ton {deviceName}</h1>
      <Feature
        icon="offline"
        tone="neutral"
        title="Rien n’est envoyé"
        text="Lumos n’a pas de serveur pour recevoir tes photos."
      />
      <Feature
        icon="person"
        tone="neutral"
        title="Aucun compte, aucun suivi"
        text="Ni inscription, ni publicité, ni statistiques."
      />
      <Feature
        icon="photos"
        tone="neutral"
        title="Séparé de ta galerie"
        text="Les photos prises dans Lumos n’y apparaissent pas."
      />
    </div>
  {:else if current === "install"}
    <div class="text top">
      <img src="logo.svg" alt="" width="72" height="72" />
      <h1>Ajoute Lumos à ton écran d’accueil</h1>
      <p class="muted">
        Elle s’ouvre alors comme une vraie app, même sans réseau.
      </p>
      <ol>
        {#if ios}
          {@render instruction(
            "share",
            "Touche Partager",
            "Dans la barre de Safari ou son menu « ··· ».",
          )}
          {@render instruction(
            "install",
            "Sur l’écran d’accueil",
            "Fais défiler la liste pour le trouver.",
          )}
          {@render instruction(
            "plus",
            "Ajouter",
            "Ouvre ensuite Lumos depuis son icône.",
          )}
        {:else}
          {@render instruction(
            "menu",
            "Ouvre le menu « ⋮ »",
            "Dans la barre du navigateur.",
          )}
          {@render instruction(
            "install",
            "Ajouter à l’écran d’accueil",
            "Ouvre ensuite Lumos depuis son icône.",
          )}
        {/if}
      </ol>
      <p class="muted small">
        Fais-le avant ta première photo : l’app installée a son propre stockage
        et ne reprend pas les photos prises dans
        {ios ? "Safari" : "le navigateur"}.
      </p>
    </div>
  {:else}
    <div class="text top welcome">
      <img src="logo.svg" alt="" width="88" height="88" />
      <h1>Bienvenue dans Lumos</h1>
      <Feature
        icon="camera"
        title="Photo rapide"
        text="Pour retenir un détail quelques jours."
      />
      <Feature
        icon="albums"
        title="Album"
        text="Pour un état des lieux ou une location, jusqu’à un an."
      />
      <Feature
        icon="timer"
        title="Tout s’efface"
        text="À la date choisie, sans rien faire. Partage avant ce que tu veux garder."
      />
      <Feature
        icon="lock"
        tone="privacy"
        title={privacyStatement}
        text="Rien n’est envoyé, à personne."
      />
    </div>
  {/if}

  <div class="next">
    {#if steps.length > 1}
      <div
        class="dots"
        role="img"
        aria-label="Étape {index + 1} sur {steps.length}"
      >
        {#each steps as name (name)}
          <span class={{ current: name === current }}></span>
        {/each}
      </div>
    {/if}
    {#if current === "install"}
      <button class="button link" onclick={advance}>
        Continuer dans {ios ? "Safari" : "le navigateur"}
      </button>
    {:else}
      <button class="button primary" onclick={advance}>
        {last ? "Commencer" : "Continuer"}
      </button>
    {/if}
  </div>
</main>

<style>
  main {
    display: flex;
    flex-direction: column;
    min-height: 100dvh;
    background: var(--surface);
  }

  .hero {
    display: grid;
    place-items: center;
    height: min(48dvh, 25.6rem);
    padding: calc(1rem + env(safe-area-inset-top)) 1.25rem 1rem;
    background: var(--paper);
  }

  .hero :global(svg) {
    height: 100%;
  }

  .hero.private {
    height: min(36dvh, 18.75rem);
    background: var(--privacy-soft);
  }

  .text {
    display: grid;
    gap: 1.1rem;
    padding: 1.75rem 1.5rem;
  }

  .text.top {
    padding-top: calc(2rem + env(safe-area-inset-top));
  }

  .welcome {
    gap: 1.6rem;
  }

  h1 {
    font-size: 2rem;
    line-height: 1.12;
    text-wrap: balance;
  }

  ol {
    display: grid;
    gap: 0.625rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  li {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem;
    border-radius: 1.1rem;
    background: var(--paper);
  }

  li strong,
  li .muted {
    display: block;
  }

  .tile {
    --icon-size: 1.6rem;
    display: grid;
    flex: none;
    place-items: center;
    width: 3rem;
    height: 3rem;
    border-radius: 0.875rem;
    background: var(--surface);
    color: #0066cc; /* like the buttons to look for */
  }

  .next {
    display: grid;
    gap: 1rem;
    margin-top: auto;
    padding: 0 1.5rem max(1.5rem, env(safe-area-inset-bottom));
  }

  .dots {
    display: flex;
    justify-content: center;
    gap: 0.5rem;
  }

  .dots span {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--muted);
    opacity: 0.4;
  }

  .dots .current {
    background: var(--ink);
    opacity: 1;
  }

  .link {
    background: none;
    color: var(--accent-text);
  }

  @media (prefers-color-scheme: dark) {
    .tile {
      color: #4da3ff;
    }
  }

  @media (min-width: 40rem) {
    main {
      width: 28rem;
      min-height: 0;
      margin: max(1rem, 50dvh - 23rem) auto;
      overflow: hidden;
      border-radius: 1.75rem;
    }

    /* The page around the introduction already has the paper colour. */
    .hero:not(.private) {
      background: var(--fill);
    }
  }
</style>
