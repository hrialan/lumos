<script lang="ts">
  import Feature from "../components/Feature.svelte";
  import Group from "../components/Group.svelte";
  import Icon from "../components/Icon.svelte";
  import PrivacyNote from "../components/PrivacyNote.svelte";
  import ScreenHeader from "../components/ScreenHeader.svelte";
  import { deviceName, mobileSystem } from "../lib/platform.ts";

  const system = mobileSystem();
  const ios = system === "ios";

  const questions = [
    {
      title: "Comment garder une photo ?",
      answer: ios
        ? "Ouvre-la, touche Partager, puis « Enregistrer l’image ». Pour un album, utilise Exporter."
        : "Ouvre-la, puis choisis Partager pour l’enregistrer hors de Lumos. Pour un album, utilise Exporter.",
      open: true,
    },
    {
      title: `Et si mon ${deviceName} est presque plein ?`,
      answer: `${ios ? "iOS" : "Le système"} peut alors effacer les données des apps web, dont Lumos. Pense à exporter les photos importantes, comme celles d’un état des lieux.`,
      open: true,
    },
    // Only phones and tablets are offered the installation.
    ...(system
      ? [
          {
            title: "Pourquoi installer l’app ?",
            answer: ios
              ? "Elle s’ouvre en plein écran, fonctionne sans réseau et iOS conserve mieux ses données que celles d’un site."
              : "Elle s’ouvre en plein écran et fonctionne sans réseau.",
          },
        ]
      : []),
    {
      title: `Que se passe-t-il si je change d’${deviceName} ?`,
      answer:
        "Ne compte pas sur le transfert : exporte avant ce dont tu as encore besoin.",
    },
  ];
</script>

<main class="screen">
  <ScreenHeader
    title="Aide"
    back={{ href: "#/", label: "Retour aux photos" }}
  />
  <div class="groups">
    <Group title="Le principe">
      <div class="principle">
        <Feature
          icon="camera"
          title="Photographie"
          text="Ce que tu dois retenir, pas ce que tu veux garder."
        />
        <Feature
          icon="timer"
          title="Lumos compte les jours"
          text="Le temps restant s’affiche sur chaque photo."
        />
        <Feature
          icon="trash"
          title="Elle s’efface"
          text="Et ta galerie n’a jamais été touchée."
        />
      </div>
    </Group>
    <Group title="Confidentialité"><PrivacyNote detailed /></Group>
    <Group title="Questions">
      {#each questions as { title, answer, open } (title)}
        <details {open}>
          <summary>{title}<Icon name="next" /></summary>
          <p class="muted small">{answer}</p>
        </details>
      {/each}
    </Group>
    <a href="#/intro/">Revoir l’introduction</a>
  </div>
</main>

<style>
  .groups {
    display: grid;
    gap: 1.6rem;
    width: min(100%, 40rem);
    margin-top: 0.5rem;
  }

  .principle {
    display: grid;
    gap: 1.1rem;
    padding: 1.1rem 1rem;
  }

  details + details {
    border-top: 1px solid var(--edge);
  }

  summary {
    --icon-size: 1rem;
    --icon-stroke: 2.4;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    min-height: 3.375rem;
    padding: 0.4rem 1rem;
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
    padding: 0 1rem 1rem;
  }

  a {
    display: grid;
    place-items: center;
    min-height: 44px;
    font-weight: 500;
    text-decoration: none;
  }
</style>
