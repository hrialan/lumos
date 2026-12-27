<script lang="ts">
  import { library } from "../lib/library.svelte.ts";
  import Reminder from "./Reminder.svelte";
</script>

<div>
  {#each library.reminders as album (album.id)}<Reminder {album} />{/each}
</div>

<style>
  div {
    display: grid;
    gap: var(--gap);
  }
</style>
