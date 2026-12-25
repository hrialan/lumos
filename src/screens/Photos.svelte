<script lang="ts">
  import AddButton from "../components/AddButton.svelte";
  import BottomBar from "../components/BottomBar.svelte";
  import Empty from "../components/Empty.svelte";
  import PhotoGrid from "../components/PhotoGrid.svelte";
  import PrivacyNote from "../components/PrivacyNote.svelte";
  import Reminders from "../components/Reminders.svelte";
  import ScreenHeader from "../components/ScreenHeader.svelte";
  import SearchEntry from "../components/SearchEntry.svelte";
  import { formatRemainingInWords } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";

  const photos = $derived(library.list({ kind: "quick" }));
  const unused = $derived(!library.photos.length && !library.albums.length);
</script>

<main class="screen with-bar">
  <ScreenHeader title="Photos" />
  {#if library.status === "unavailable"}
    <section class="card" role="alert">
      <h2>Stockage inaccessible</h2>
      <p>
        Lumos ne peut enregistrer aucune photo. Le navigateur bloque le stockage
        local, peut-être à cause de la navigation privée. Autorise-le, puis
        rouvre Lumos.
      </p>
    </section>
  {:else if library.status === "blocked"}
    <section class="card" role="alert">
      <h2>Lumos est ouvert ailleurs</h2>
      <p>Ferme les autres onglets Lumos pour terminer la mise à jour.</p>
    </section>
  {:else if library.status === "ready"}
    <SearchEntry />
    <Reminders />
    {#if photos.length}
      <PhotoGrid {photos} list={{ kind: "quick" }} />
      <PrivacyNote />
    {:else}
      <Empty
        illustration="empty-photos"
        title={unused ? "Prends ta première photo" : "Aucune photo rapide"}
      >
        <p>
          {unused ? "Elle" : "La prochaine"} s’effacera dans
          {formatRemainingInWords(library.quickDuration, 0)}. Tu peux changer
          cette durée quand tu veux.
        </p>
        <PrivacyNote />
      </Empty>
    {/if}
  {/if}
</main>

<BottomBar current="photos">
  <AddButton source="import" label="Importer des photos" />
  <AddButton source="camera" label="Prendre une photo" />
</BottomBar>
