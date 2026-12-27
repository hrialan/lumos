<script lang="ts">
  import Chalet from "../components/Chalet.svelte";
  import Feature from "../components/Feature.svelte";
  import Icon, { type IconName } from "../components/Icon.svelte";
  import Illustration from "../components/Illustration.svelte";
  import { privacyStatement } from "../components/PrivacyNote.svelte";
  import { formatRemainingInWords } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { introSteps, mobileSystem } from "../lib/platform.ts";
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
    <Chalet />
    <div class="text">
      <h1>Des photos qui s’effacent toutes seules</h1>
      <p class="muted">
        Une place de parking, un casier, un code&nbsp;: tu en as besoin quelques
        jours{ios
          ? ", pas dans ta galerie pour toujours"
          : ". Lumos efface ensuite la photo pour toi"}.
      </p>
    </div>
  {:else if current === "privacy"}
    <div class="hero"><Illustration name="privacy" /></div>
    <div class="text">
      <h1>{privacyStatement}</h1>
      <Feature
        icon="offline"
        title="Lumos ne les envoie nulle part"
        text="L’app n’a pas de serveur pour recevoir tes photos."
      />
      <Feature
        icon="person"
        title="Ni compte, ni publicité"
        text="Lumos ne mesure pas ce que tu fais."
      />
      {#if ios}
        <Feature
          icon="photos"
          title="Hors de ta galerie"
          text="Les photos prises dans Lumos n’y apparaissent pas."
        />
      {/if}
    </div>
  {:else if current === "install"}
    <div class="text top">
      <img src="logo.svg" alt="" width="72" height="72" />
      <h1>Ajoute Lumos à ton écran d’accueil</h1>
      <p class="muted">
        Fais-le avant ta première photo.
        {ios
          ? "Dans Safari, tes photos peuvent être effacées si tu n’ouvres pas Lumos pendant 7\u00a0jours."
          : "Lumos s’ouvrira en plein écran, même sans réseau."}
      </p>
      <ol>
        {#if ios}
          {@render instruction(
            "share",
            "Touche Partager",
            "Dans la barre de Safari ou son menu «\u00a0···\u00a0».",
          )}
          {@render instruction(
            "install",
            "Sur l’écran d’accueil",
            "Fais défiler la liste pour trouver ce bouton.",
          )}
          {@render instruction(
            "plus",
            "Ajouter",
            "Ouvre ensuite Lumos depuis son icône.",
          )}
        {:else}
          {@render instruction(
            "menu",
            "Ouvre le menu «\u00a0⋮\u00a0»",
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
        Les photos déjà prises dans {ios ? "Safari" : "le navigateur"} ne seront pas
        dans l’app installée.
      </p>
    </div>
  {:else}
    <div class="text top welcome">
      <img src="logo.svg" alt="" width="88" height="88" />
      <h1>Bienvenue dans Lumos</h1>
      <Feature
        icon="camera"
        title="Photo rapide"
        text={`Pour une place de parking, un casier ou un code. Elle s’efface après ${formatRemainingInWords(library.quickDuration, 0)}.`}
      />
      <Feature
        icon="albums"
        title="Album"
        text="Pour un état des lieux ou une location. Toutes ses photos s’effacent ensemble, après un an au plus."
      />
      <Feature
        icon="share"
        title="Garder une photo"
        text="Partage-la avant la fin pour l’enregistrer ailleurs."
      />
      <Feature
        icon="lock"
        title={privacyStatement}
        text="Lumos ne les envoie nulle part."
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
    background: var(--paper);
  }

  main > :global(.chalet) {
    height: min(48dvh, 100vw, 25.6rem);
    margin: calc(var(--gap) + env(safe-area-inset-top)) var(--gap) 0;
    border-radius: var(--radius-card);
  }

  .hero {
    display: grid;
    place-items: center;
    height: min(36dvh, 18.75rem);
    padding: calc(1rem + env(safe-area-inset-top)) 1.25rem 1rem;
    background: var(--fill);
  }

  .hero :global(svg) {
    height: 100%;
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
    font-size: 2.125rem;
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
    border-radius: var(--radius);
    background: var(--fill);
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
    background: var(--paper);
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
  }

  @media (min-width: 40rem) {
    main {
      width: 28rem;
      min-height: 0;
      margin: max(1rem, 50dvh - 23rem) auto;
      overflow: hidden;
      border: 1px solid var(--edge);
      border-radius: 1.75rem;
    }
  }
</style>
