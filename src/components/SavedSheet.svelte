<script lang="ts">
  // Confirms a quick photo just taken: when it goes, and what can be changed.
  import type { Photo } from "../lib/db.ts";
  import { formatMoment } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";
  import Cover from "./Cover.svelte";
  import DurationSwitch from "./DurationSwitch.svelte";
  import Sheet from "./Sheet.svelte";

  let { photo, onclose }: { photo: Photo; onclose: () => void } = $props();

  let note = $state("");
  let failed = false;

  /** A failure is explained in the sheet, which then keeps the text. */
  async function finish() {
    failed = !!note.trim() && !(await library.setNote(photo.id, note));
    if (!failed) onclose();
  }

  /** Also saves the note, but a failure already explained must not trap. */
  function dismiss() {
    if (failed) onclose();
    else void finish();
  }
</script>

<Sheet title="Photo enregistrée" onclose={dismiss}>
  {#snippet media()}
    <div class="photo"><Cover {photo} /></div>
  {/snippet}
  <p class="muted">
    Elle s’efface {formatMoment(library.deadline(photo), library.now)}.
  </p>
  <form
    class="stack"
    onsubmit={(event) => {
      event.preventDefault();
      void finish();
    }}
  >
    <div class="duration">
      <span>Durée</span>
      <DurationSwitch
        label="Durée"
        value={library.deadline(photo) - photo.addedAt}
        start={photo.addedAt}
        now={library.now}
        onselect={(duration) => library.setPhotoDuration(photo.id, duration)}
      />
    </div>
    <input
      class="field"
      aria-label="Note"
      placeholder="Ajouter une note"
      maxlength="1000"
      autocomplete="off"
      bind:value={note}
    />
    <button class="button primary">OK</button>
  </form>
</Sheet>

<style>
  .photo {
    position: relative;
    height: min(16rem, 30dvh);
    overflow: hidden;
    border-radius: var(--radius-group);
    background: var(--fill);
  }

  p {
    margin-top: -0.75rem;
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
