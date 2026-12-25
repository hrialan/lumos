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

<label class={[source, { prominent, busy: saving }]}>
  <input
    type="file"
    accept="image/*"
    capture={source === "camera" ? "environment" : undefined}
    multiple={source === "import"}
    disabled={saving || library.status !== "ready"}
    onclick={() => (destination = albumId)}
    onchange={add}
  />
  <Icon name={source === "camera" ? "camera" : "image"} />
  <span class={{ "visually-hidden": !prominent }}>
    {saving ? "Enregistrement…" : label}
  </span>
</label>

<style>
  label {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.6rem;
    min-width: 44px;
    min-height: 44px;
    border-radius: 999px;
    font-weight: 600;
    cursor: pointer;
    touch-action: manipulation;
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

  .camera {
    min-width: 4.25rem;
    min-height: 4.25rem;
    background: var(--accent);
    color: #fff;
    box-shadow: 0 2px 10px rgb(0 0 0 / 25%);
  }

  .camera.prominent {
    padding: 0 1.4rem;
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
