<script lang="ts">
  import { formatDate, formatDateTime } from "../lib/format.ts";
  import { DAY, selectableDurations, type Duration } from "../lib/retention.ts";

  let {
    legend,
    durations,
    start,
    now,
    value = $bindable(),
    showDates = true,
  }: {
    legend: string;
    durations: readonly Duration[];
    start: number;
    now: number;
    value: number;
    showDates?: boolean;
  } = $props();

  const name = $props.id();
  const selectable = $derived(
    new Set(selectableDurations(durations, start, now).map(({ ms }) => ms)),
  );
</script>

<fieldset>
  <legend>{legend}</legend>
  {#each durations as { label, ms } (ms)}
    <label>
      <input
        type="radio"
        {name}
        value={ms}
        bind:group={value}
        disabled={!selectable.has(ms)}
      />
      <span>{label}</span>
      {#if !selectable.has(ms)}
        <span class="muted">déjà écoulée</span>
      {:else if showDates}
        <span class="muted">
          {ms <= DAY ? formatDateTime(start + ms) : formatDate(start + ms)}
        </span>
      {/if}
    </label>
  {/each}
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }

  legend {
    padding: 0 0 0.25rem;
    font-weight: 600;
  }

  label {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-height: 44px;
    border-bottom: 1px solid var(--edge);
  }

  label:has(:disabled) {
    opacity: 0.6;
  }

  input {
    width: 1.25rem;
    height: 1.25rem;
    margin: 0;
    accent-color: var(--accent);
  }

  .muted {
    margin-left: auto;
    font-size: 0.9rem;
    text-align: right;
  }
</style>
