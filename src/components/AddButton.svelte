<script lang="ts">
  // Opens the system camera, or the image picker when `source` is "import".
  // The label wraps a real file input, the form verified on iPhone.
  import { library } from "../lib/library.svelte.ts";
  import Icon, { type IconName } from "./Icon.svelte";

  let {
    source,
    albumId = null,
    label,
    look = "round",
    icon = source,
    onadded,
    onfinish,
  }: {
    source: "camera" | "import";
    albumId?: string | null;
    label: string;
    /** "wide" and "row" show the label, "row" inside a sheet. */
    look?: "round" | "wide" | "row";
    icon?: IconName;
    /** Receives the ids of the saved photos, at least one. */
    onadded?: (ids: string[]) => void;
    /** The input has reported a choice, now handled, or a cancellation. */
    onfinish?: () => void;
  } = $props();

  let saving = $state(false);
  /** Such as "3/15", when there are several files. */
  let progress = $state("");
  // Fixed when the input opens: the photo goes where the user asked for it.
  let destination: string | null = null;

  async function add(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const files = [...(input.files ?? [])];
    if (!files.length) return onfinish?.();
    saving = true;
    // A photo just taken shows by itself, imported ones are counted.
    const added = await library.add(
      files,
      destination,
      source === "import",
      (done) => {
        progress = files.length > 1 ? `${done + 1}/${files.length}` : "";
      },
    );
    saving = false;
    progress = "";
    input.value = ""; // the same file can be chosen again
    if (added.length) onadded?.(added);
    onfinish?.();
  }
</script>

<label
  class={[
    look === "row" ? "button" : "floating",
    look,
    { primary: source === "camera" },
  ]}
>
  <input
    type="file"
    accept="image/*"
    capture={source === "camera" ? "environment" : undefined}
    multiple={source === "import"}
    disabled={saving || library.status !== "ready"}
    onclick={() => (destination = albumId)}
    onchange={add}
    oncancel={onfinish}
  />
  {#if progress && look === "round"}
    <span class="progress" aria-hidden="true">{progress}</span>
  {:else}
    <Icon name={icon} />
  {/if}
  <span class={{ "visually-hidden": look === "round" }}>
    {saving ? `Enregistrement… ${progress}` : label}
  </span>
</label>

<style>
  label {
    position: relative;
  }

  /* Covers the button, so that the tap lands on the input itself. */
  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border-radius: inherit;
    opacity: 0;
    cursor: inherit;
  }

  .primary {
    --icon-size: min(1.75rem, 9vw);
    min-width: min(4rem, 20vw);
    min-height: min(4rem, 20vw);
  }

  .wide {
    flex: 0 1 26rem;
    gap: 0.625rem;
    padding: 0 clamp(0.75rem, 4vw, 1.5rem);
    font-size: min(1rem, 4.6vw); /* enlarged text still fits on one line */
  }

  label:has(:focus-visible) {
    outline: 3px solid var(--ink);
    outline-offset: 3px;
  }

  .progress {
    font-size: 0.8125rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
  }

  label:has(:disabled):not(:has(.progress)) {
    opacity: 0.45;
    cursor: default;
  }
</style>
