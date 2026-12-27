<script lang="ts">
  import { bulkAdvice } from "../components/BulkImport.svelte";
  import Feature from "../components/Feature.svelte";
  import Icon from "../components/Icon.svelte";
  import PrivacyNote from "../components/PrivacyNote.svelte";
  import ScreenHeader from "../components/ScreenHeader.svelte";
  import { deviceName, isInstalled, mobileSystem } from "../lib/platform.ts";

  const ios = mobileSystem() === "ios";

  const questions = [
    {
      title: "Comment prendre beaucoup de photos\u00a0?",
      answer: `Avec Lumos, l’appareil photo s’ouvre pour une photo à la fois\u00a0: touche «\u00a0Encore une photo\u00a0» pour enchaîner. Pour une longue série, ouvre un album. ${bulkAdvice}`,
    },
    {
      title: "Pourquoi ne pas utiliser ma galerie\u00a0?",
      answer:
        "Une photo y reste jusqu’à ce que tu la supprimes. Dans Lumos, elle s’efface sans que tu aies à y penser.",
    },
    {
      title: "Et si j’importe une photo de ma galerie\u00a0?",
      answer:
        "Lumos en fait une copie. L’original reste dans ta galerie\u00a0: à toi de le supprimer.",
    },
    {
      title: "Peut-on récupérer une photo effacée\u00a0?",
      answer: "Non, Lumos n’a pas de corbeille.",
    },
    {
      title: "Et si Lumos est fermé à ce moment-là\u00a0?",
      answer: "La photo s’efface dès que tu rouvres Lumos.",
    },
    {
      title: "Y a-t-il un rappel avant l’effacement\u00a0?",
      answer:
        "Pour un album, un rappel s’affiche dans Lumos trois jours avant. Il n’y a pas de notification\u00a0: pense à ouvrir l’app.",
    },
    {
      title: "Puis-je perdre mes photos plus tôt\u00a0?",
      answer: `Oui. ${ios ? "iOS" : "Le système"} peut effacer les données de Lumos si le stockage est presque plein. Exporte ce qui est important, comme un état des lieux.`,
    },
    // The installed app is exempt from this limit.
    ...(ios && !isInstalled()
      ? [
          {
            title: "Et dans Safari, sans installer Lumos\u00a0?",
            answer:
              "Tes photos peuvent être effacées si tu n’ouvres pas Lumos pendant 7\u00a0jours. Installe l’app avant de t’en servir.",
          },
        ]
      : []),
    {
      title: "Quelqu’un d’autre peut-il voir mes photos\u00a0?",
      answer: `Pas par Internet. Mais Lumos n’a pas de code\u00a0: une personne qui utilise ton ${deviceName} déverrouillé peut l’ouvrir.`,
    },
    {
      title: `Et si je change d’${deviceName}\u00a0?`,
      answer:
        "Tes photos risquent de ne pas suivre. Avant de changer, exporte celles dont tu as encore besoin.",
    },
  ];
</script>

<main class="screen">
  <ScreenHeader
    title="Aide"
    back={{ href: "#/", label: "Retour aux photos" }}
  />
  <div class="groups">
    <section>
      <h2>Lire tes photos</h2>
      <Feature
        icon="timer"
        title="Le temps affiché"
        text="Ce qu’il reste avant que la photo s’efface."
      />
      <Feature
        icon="grow"
        title="La taille"
        text="Les prochaines à s’effacer sont les plus grandes."
      />
      <Feature
        icon="first"
        title="L’ordre"
        text="La prochaine à s’effacer est toujours en haut."
      />
    </section>
    <div class="privacy"><PrivacyNote look="block" /></div>
    <section>
      <h2>Garder une photo</h2>
      <Feature
        icon="plus"
        title="Quelques jours de plus"
        text="Ouvre-la et change sa durée, jusqu’à 30&nbsp;jours après l’ajout."
      />
      <Feature
        icon="albums"
        title="Plusieurs mois"
        text="Déplace-la dans un album, jusqu’à un an après sa création."
      />
      <Feature
        icon="share"
        title="Pour toujours"
        text={ios
          ? "Touche Partager, puis «\u00a0Enregistrer l’image\u00a0»."
          : "Touche Partager et enregistre-la hors de Lumos."}
      />
    </section>
    <section class="questions">
      <h2>Questions</h2>
      {#each questions as { title, answer } (title)}
        <details>
          <summary>{title}<Icon name="next" /></summary>
          <p class="muted">{answer}</p>
        </details>
      {/each}
    </section>
    <a href="#/intro/">Revoir l’introduction</a>
  </div>
</main>

<style>
  .groups {
    display: grid;
    gap: 1.6rem;
    margin-top: 0.5rem;
  }

  section {
    display: grid;
    gap: 1.1rem;
  }

  .privacy {
    border-radius: var(--radius-group);
    background: var(--fill);
  }

  .questions {
    gap: 0;
  }

  details {
    border-bottom: 1px solid var(--edge);
  }

  summary {
    --icon-size: 1rem;
    --icon-stroke: 2.4;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 3.375rem;
    padding: 0.4rem 0;
    font-weight: 600;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary:focus-visible {
    outline-offset: -3px;
  }

  summary :global(svg) {
    color: var(--muted);
    transform: rotate(90deg);
  }

  details[open] summary :global(svg) {
    transform: rotate(-90deg);
  }

  details p {
    padding: 0 0 1rem;
  }

  a {
    display: grid;
    place-items: center;
    min-height: 44px;
    font-weight: 600;
  }
</style>
