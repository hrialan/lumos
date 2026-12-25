<script lang="ts">
  import BackLink from "../components/BackLink.svelte";
  import Empty from "../components/Empty.svelte";
  import PhotoGrid from "../components/PhotoGrid.svelte";
  import { plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import { listHref, router } from "../lib/router.svelte.ts";

  let { query }: { query: string } = $props();

  const photos = $derived(library.list({ kind: "search", query }));
</script>

<main class="screen">
  <header>
    <BackLink href="#/" label="Retour aux photos" />
    <h1 class="visually-hidden">Recherche</h1>
    <!-- svelte-ignore a11y_autofocus -->
    <input
      class="field"
      type="search"
      aria-label="Rechercher dans toutes les photos"
      placeholder="Note, album ou date"
      autocomplete="off"
      autofocus
      value={query}
      oninput={(event) =>
        router.replace(
          listHref({ kind: "search", query: event.currentTarget.value }),
        )}
    />
  </header>
  {#if query.trim()}
    <p class="muted" role="status">
      {photos.length ? plural(photos.length, "photo") : "Aucune photo trouvée"}
    </p>
    <PhotoGrid {photos} list={{ kind: "search", query }} />
  {:else}
    <Empty title="Recherche">
      <p>
        Dans les notes, les noms d’albums et les dates de toutes les photos.
      </p>
    </Empty>
  {/if}
</main>

<style>
  header {
    display: flex;
    gap: 0.5rem;
  }

  .field {
    border-color: transparent;
    background: var(--fill);
  }

  .field::placeholder {
    color: var(--muted);
    opacity: 1;
  }
</style>
