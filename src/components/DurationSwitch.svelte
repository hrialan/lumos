<script lang="ts">
  // The five durations of a quick photo. A tap applies at once.
  import { formatRemaining } from "../lib/format.ts";
  import { QUICK_DURATIONS, selectableDurations } from "../lib/retention.ts";

  let {
    label,
    value,
    start,
    now = 0,
    onselect,
  }: {
    /** Accessible name of the group. */
    label: string;
    value: number;
    /** Addition of the photo: disables the durations elapsed since then. */
    start?: number;
    now?: number;
    /** Returns false when the change failed. */
    onselect: (duration: number) => Promise<boolean>;
  } = $props();

  const name = $props.id();
  // Follows the value, and is ahead of it while a change is being saved.
  let chosen = $derived(value);
  const selectable = $derived(
    selectableDurations(QUICK_DURATIONS, start ?? now, now),
  );

  async function select(duration: number) {
    if (!(await onselect(duration))) chosen = value;
  }
</script>

<div role="radiogroup" aria-label={label}>
  {#each QUICK_DURATIONS as duration (duration.ms)}
    {const elapsed = $derived(!selectable.includes(duration))}
    <label>
      <input
        type="radio"
        {name}
        aria-label={elapsed
          ? `${duration.label}, déjà écoulée`
          : duration.label}
        value={duration.ms}
        disabled={elapsed}
        bind:group={chosen}
        onchange={() => select(duration.ms)}
      />
      {formatRemaining(duration.ms, 0)}
    </label>
  {/each}
</div>

<style>
  div {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    padding: 3px;
    border-radius: 1.5rem;
    background: var(--switch, var(--fill));
  }

  label {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 44px;
    border-radius: 1.35rem;
    font-size: min(1rem, 4.2vw);
    font-weight: 600;
    text-align: center;
    white-space: nowrap;
    cursor: pointer;
  }

  input {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    margin: 0;
    opacity: 0;
    cursor: inherit;
  }

  label:has(:checked) {
    background: var(--action);
    color: var(--on-action);
  }

  label:has(:disabled) {
    color: var(--muted);
    text-decoration: line-through;
    opacity: 0.6;
    cursor: default;
  }

  label:has(:focus-visible) {
    outline: 3px solid var(--ink);
    outline-offset: 2px;
  }
</style>
