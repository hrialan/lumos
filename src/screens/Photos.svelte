<script lang="ts">
  import AddButton from "../components/AddButton.svelte";
  import Empty from "../components/Empty.svelte";
  import Icon from "../components/Icon.svelte";
  import InstallCard from "../components/InstallCard.svelte";
  import PhotoGrid from "../components/PhotoGrid.svelte";
  import Reminders from "../components/Reminders.svelte";
  import Tabs from "../components/Tabs.svelte";
  import { library } from "../lib/library.svelte.ts";

  const photos = $derived(library.list({ kind: "quick" }));
  const unused = $derived(!library.photos.length && !library.albums.length);
</script>

<main class="screen">
  <Tabs current="photos" />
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
    <Reminders />
    {#if unused}<InstallCard />{/if}
    {#if photos.length}
      <PhotoGrid {photos} list={{ kind: "quick" }} />
    {:else}
      <Empty image="empty.svg" title="Aucune photo rapide">
        <p>
          Prends en photo ce que tu veux retenir. Lumos l’efface tout seul, et
          ta galerie reste intacte.
        </p>
        {#if unused}
          <ul>
            <li><img src="parking.svg" alt="" />Ta place de parking</li>
            <li><img src="keys.svg" alt="" />Un numéro de casier</li>
            <li><img src="hills.jpg" alt="" />Un état des lieux</li>
          </ul>
        {/if}
      </Empty>
    {/if}
  {/if}
</main>

<div class="bar">
  <AddButton source="import" label="Importer des photos" />
  <AddButton source="camera" label="Prendre une photo" />
  <a class="icon-button" href="#/search/" aria-label="Rechercher">
    <Icon name="search" />
  </a>
</div>

<style>
  ul {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.75rem;
    width: min(100%, 26rem);
    margin: 0.5rem 0 0;
    padding: 0;
    font-size: 0.85rem;
    list-style: none;
  }

  ul img {
    display: block;
    width: 100%;
    height: 4rem;
    margin-bottom: 0.4rem;
    border-radius: 0.5rem;
    object-fit: cover;
    object-position: right;
  }
</style>
