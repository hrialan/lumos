<script lang="ts">
  // Opens the system camera, or the image picker when `source` is "import".
  // The label wraps a real file input, the form verified on iPhone.
  import { library } from "../lib/library.svelte.ts";
  import Icon from "./Icon.svelte";

  let {
    source,
    albumId = null,
    label,
    prominent = false,
    onadded,
  }: {
    source: "camera" | "import";
    albumId?: string | null;
    label: string;
    /** Shows the label next to the icon. */
    prominent?: boolean;
    onadded?: () => void;
  } = $props();

  let saving = $state(false);
  // Fixed when the input opens: the photo goes where the user asked for it.
  let destination: string | null = null;

  async function add(event: Event & { currentTarget: HTMLInputElement }) {
    const input = event.currentTarget;
    const files = [...(input.files ?? [])];
    if (!files.length) return;
    saving = true;
    const added = await library.add(files, destination);
    saving = false;
    input.value = ""; // the same file can be chosen again
    if (added) onadded?.();
  }
</script>

<label class={["floating", { primary: source === "camera", prominent }]}>
  <input
    type="file"
    accept="image/*"
    capture={source === "camera" ? "environment" : undefined}
    multiple={source === "import"}
    disabled={saving || library.status !== "ready"}
    onclick={() => (destination = albumId)}
    onchange={add}
  />
  <Icon name={source === "camera" ? "camera" : "import"} />
  <span class={{ "visually-hidden": !prominent }}>
    {saving ? "Enregistrement…" : label}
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
    opacity: 0;
    cursor: inherit;
  }

  .primary {
    --icon-size: 2rem;
    min-width: 4.25rem;
    min-height: 4.25rem;
  }

  .prominent {
    --icon-size: 1.75rem;
    gap: 0.625rem;
    min-height: 4rem;
    padding: 0 clamp(0.75rem, 4vw, 1.5rem);
  }

  label:has(:focus-visible) {
    outline: 3px solid var(--accent-text);
    outline-offset: 3px;
  }

  label:has(:disabled) {
    opacity: 0.45;
    cursor: default;
  }
</style>
