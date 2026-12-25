<script lang="ts">
  import BackLink from "../components/BackLink.svelte";
  import DurationPicker from "../components/DurationPicker.svelte";
  import InstallCard from "../components/InstallCard.svelte";
  import { library } from "../lib/library.svelte.ts";
  import { QUICK_DURATIONS } from "../lib/retention.ts";

  // False as well when the browser cannot tell.
  const persisted = Promise.resolve(navigator.storage?.persisted?.() ?? false);
</script>

<main class="screen">
  <header>
    <BackLink href="#/" label="Retour aux photos" />
    <h1>Réglages</h1>
  </header>
  <section class="card">
    <DurationPicker
      legend="Durée des nouvelles photos rapides"
      durations={QUICK_DURATIONS}
      start={library.now}
      now={library.now}
      showDates={false}
      bind:value={
        () => library.quickDuration,
        (duration) => void library.setQuickDuration(duration)
      }
    />
    <p class="muted">Les photos déjà enregistrées gardent leur date.</p>
  </section>
  <section class="card">
    <h2>Stockage</h2>
    {#await persisted.catch(() => false) then granted}
      <p>
        {#if granted}
          Protégé : le système n’efface pas tes photos pour gagner de la place.
        {:else}
          Non protégé : le système peut effacer tes photos s’il manque de place.
        {/if}
      </p>
    {/await}
    <p class="muted">
      Photos, notes et réglages restent sur cet appareil. Lumos n’envoie rien et
      ne mesure rien.
    </p>
  </section>
  <InstallCard />
  <p class="muted">Lumos v{__LUMOS_VERSION__}</p>
</main>

<style>
  header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
</style>
