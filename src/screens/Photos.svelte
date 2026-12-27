<script lang="ts">
  import AddButton from "../components/AddButton.svelte";
  import AddSheet from "../components/AddSheet.svelte";
  import AlbumForm from "../components/AlbumForm.svelte";
  import BottomBar from "../components/BottomBar.svelte";
  import Empty from "../components/Empty.svelte";
  import FirstScreen from "../components/FirstScreen.svelte";
  import Icon from "../components/Icon.svelte";
  import LatestPhoto from "../components/LatestPhoto.svelte";
  import PrivacyNote from "../components/PrivacyNote.svelte";
  import Reminders from "../components/Reminders.svelte";
  import SavedSheet from "../components/SavedSheet.svelte";
  import TopActions from "../components/TopActions.svelte";
  import Wall from "../components/Wall.svelte";
  import { formatRemainingInWords } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";

  const ready = $derived(library.status === "ready");
  const photos = $derived(library.list({ kind: "quick" }));

  // The wall stays until the erasure of its last photo has ended.
  let erasing = $state(false);
  $effect.pre(() => {
    if (photos.length) erasing = true;
  });
  const wall = $derived(photos.length > 0 || erasing);
  const unused = $derived(
    ready && !wall && !library.photos.length && !library.albums.length,
  );

  /** The most recent photo, unless the wall already shows it in front. */
  const latest = $derived.by(() => {
    const newest = library.photos.find((photo) => !photo.albumId);
    return newest && photos.indexOf(newest) > 2 ? newest : undefined;
  });

  let sheet = $state<"add" | "album" | null>(null);
  /** The photos taken in a row, until they are confirmed. */
  let series = $state<string[]>([]);
  const saved = $derived(
    photos
      .filter(({ id }) => series.includes(id))
      .sort((a, b) => a.addedAt - b.addedAt),
  );
  const close = () => (sheet = null);
</script>

{#snippet reminders()}<Reminders />{/snippet}

<main class={["screen bleed with-bar", { latest }]}>
  <h1 class="visually-hidden">Photos</h1>
  <TopActions />
  {#if library.status === "unavailable"}
    <section class="card problem" role="alert">
      <h2>Stockage inaccessible</h2>
      <p>
        Lumos ne peut enregistrer aucune photo&nbsp;: le navigateur bloque le
        stockage. Quitte la navigation privée ou autorise le stockage, puis
        rouvre Lumos.
      </p>
    </section>
  {:else if library.status === "blocked"}
    <section class="card problem" role="alert">
      <h2>Lumos est ouvert ailleurs</h2>
      <p>Ferme les autres onglets Lumos pour terminer la mise à jour.</p>
    </section>
  {:else if wall}
    <div class="wall">
      <PrivacyNote look="photo" />
      <Wall
        {photos}
        onerased={() => (erasing = photos.length > 0)}
        children={library.reminders.length ? reminders : undefined}
      />
    </div>
  {:else if unused}
    <FirstScreen />
  {:else if ready}
    <div class="reminders"><Reminders /></div>
    <Empty title="Aucune photo rapide">
      <p>
        La prochaine s’effacera au bout de
        {formatRemainingInWords(library.quickDuration, 0)}. Tu peux changer
        cette durée quand tu veux.
      </p>
      <PrivacyNote />
    </Empty>
  {/if}
</main>

<BottomBar current={unused ? undefined : "photos"}>
  {#snippet above()}
    {#if latest}<LatestPhoto photo={latest} {photos} />{/if}
  {/snippet}
  {#if unused}
    {@render camera()}
    {@render add()}
  {:else}
    {@render add()}
    {@render camera()}
  {/if}
</BottomBar>

{#snippet camera()}
  <AddButton
    source="camera"
    look={unused ? "wide" : "round"}
    label="Prendre une photo"
    onadded={(ids) => (series = ids)}
  />
{/snippet}

{#snippet add()}
  <button
    class={["floating", { large: unused }]}
    aria-label="Ajouter"
    disabled={!ready}
    onclick={() => (sheet = "add")}
  >
    <Icon name="plus" />
  </button>
{/snippet}

{#if sheet === "add"}
  <AddSheet
    albums={unused}
    onalbum={() => (sheet = "album")}
    onclose={() => {
      // Does not close what the user opened meanwhile.
      if (sheet === "add") close();
    }}
  />
{:else if sheet === "album"}
  <AlbumForm onclose={close} />
{/if}
{#if saved.length}
  <SavedSheet
    photos={saved}
    onadded={(ids) => series.push(...ids)}
    onclose={() => (series = [])}
  />
{/if}

<style>
  .wall {
    position: relative;
    padding: var(--gap);
  }

  /* The end of the wall scrolls above the shortcut. */
  main.latest {
    padding-bottom: calc(var(--bar-height) + var(--bar-bottom) + 4.5rem);
  }

  .problem {
    margin: 4.5rem var(--gutter) 0;
  }

  .reminders {
    padding: 4.5rem var(--gap) 0;
  }

  .large {
    min-width: min(4rem, 20vw);
    min-height: min(4rem, 20vw);
    background: var(--fill);
    box-shadow: none;
    backdrop-filter: none;
  }
</style>
