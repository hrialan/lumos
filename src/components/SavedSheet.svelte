<script lang="ts">
  // Confirms the photos just taken, and chains the next one: the system camera
  // gives one photo each time it opens. They are already stored, so closing the
  // sheet, or iOS discarding the page, loses nothing.
  import type { Photo } from "../lib/db.ts";
  import { formatMoment, plural } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import AddButton from "./AddButton.svelte";
  import BulkImport from "./BulkImport.svelte";
  import ConfirmDelete from "./ConfirmDelete.svelte";
  import Cover from "./Cover.svelte";
  import DurationSwitch from "./DurationSwitch.svelte";
  import Icon from "./Icon.svelte";
  import Sheet from "./Sheet.svelte";
  import Thumbnail from "./Thumbnail.svelte";

  let {
    photos,
    albumId = null,
    onadded,
    onclose,
  }: {
    /** The series, in the order it was taken. At least one photo. */
    photos: Photo[];
    /** Null for quick photos, whose duration and note can be set here. */
    albumId?: string | null;
    onadded: (ids: string[]) => void;
    onclose: () => void;
  } = $props();

  const first = $derived(photos[0]!);
  const latest = $derived(photos.at(-1)!);
  const others = $derived(photos.slice(0, -1).reverse());
  const duration = $derived(library.deadline(first) - first.addedAt);

  let note = $state("");
  /** The photo to delete, once confirmed. */
  let missed = $state<string | null>(null);
  let failed = false;

  /** The note is only offered for a single photo. */
  async function saveNote(): Promise<boolean> {
    failed = !!note.trim() && !(await library.setNote(first.id, note));
    if (!failed) note = "";
    return !failed;
  }

  /** A failure is explained in the sheet, which then keeps the text. */
  async function finish() {
    if (await saveNote()) onclose();
  }

  /** Also saves the note, but a failure already explained must not trap. */
  function dismiss() {
    if (failed) onclose();
    else void finish();
  }

  /** One choice for the whole series. */
  async function setDuration(value: number): Promise<boolean> {
    for (const { id } of photos) {
      if (!(await library.setPhotoDuration(id, value))) return false;
    }
    return true;
  }

  /** Deleting the only photo of the series closes the sheet. */
  async function remove(id: string) {
    missed = null;
    if (id === first.id) note = "";
    await library.deletePhoto(id);
  }

  async function extend(ids: string[]) {
    if (!albumId) {
      await saveNote();
      // The next photos follow the duration chosen for the first.
      if (duration !== library.quickDuration) {
        for (const id of ids) await library.setPhotoDuration(id, duration);
      }
    }
    onadded(ids);
  }
</script>

<Sheet
  title={photos.length > 1
    ? plural(photos.length, "photo enregistrée", "photos enregistrées")
    : "Photo enregistrée"}
  onclose={dismiss}
>
  {#snippet media()}
    <div class="photo">
      <Cover photo={latest} />
      <button
        class="icon-button"
        aria-label="Supprimer cette photo"
        onclick={() => (missed = latest.id)}
      >
        <Icon name="trash" />
      </button>
    </div>
    {#if others.length}
      <ul aria-hidden="true">
        {#each others as { id, thumb } (id)}
          <li><Thumbnail bytes={thumb} /></li>
        {/each}
      </ul>
    {/if}
  {/snippet}
  {#if !albumId}
    <p class="muted">
      {photos.length > 1 ? "Elles s’effacent" : "Elle s’efface"}
      {formatMoment(library.deadline(first), library.now)}.
    </p>
  {/if}
  <form
    class="stack"
    onsubmit={(event) => {
      event.preventDefault();
      void finish();
    }}
  >
    {#if !albumId}
      <div class="duration">
        <span>Durée</span>
        <DurationSwitch
          label="Durée"
          value={duration}
          start={first.addedAt}
          now={library.now}
          onselect={setDuration}
        />
      </div>
      {#if photos.length === 1}
        <input
          class="field"
          aria-label="Note"
          placeholder="Ajouter une note"
          maxlength="1000"
          autocomplete="off"
          bind:value={note}
        />
      {/if}
    {/if}
    <div class="next">
      <AddButton
        source="camera"
        look="row"
        {albumId}
        label="Encore une photo"
        onadded={extend}
      />
      <button class="button">Terminer</button>
    </div>
  </form>
  {#if albumId}<BulkImport {albumId} onadded={onclose} />{/if}
</Sheet>

{#if missed}
  <ConfirmDelete
    title="Supprimer cette photo&nbsp;?"
    message="Elle sera définitivement supprimée de Lumos."
    onconfirm={() => missed && remove(missed)}
    onclose={() => (missed = null)}
  />
{/if}

<style>
  .photo {
    position: relative;
    height: min(16rem, 30dvh);
    overflow: hidden;
    border-radius: var(--radius-group);
    background: var(--fill);
  }

  .photo button {
    position: absolute;
    right: 0.5rem;
    bottom: 0.5rem;
    background: var(--float);
    box-shadow: var(--float-shadow);
  }

  /* The others of the series, the latest first. */
  ul {
    display: flex;
    gap: 4px;
    margin: 0;
    padding: 0;
    overflow-x: auto;
    list-style: none;
    scrollbar-width: none;
  }

  li {
    flex: none;
    width: 3rem;
    height: 3rem;
    overflow: hidden;
    border-radius: 0.75rem;
  }

  p {
    margin-top: -0.75rem;
  }

  /* Side by side, unless the text is enlarged. */
  .next {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .next > :global(.button) {
    flex: 1 1 auto;
    min-height: 3.5rem;
  }

  .duration {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 1rem;
    font-weight: 600;
  }

  .field::placeholder {
    color: var(--muted);
    opacity: 1;
  }
</style>
