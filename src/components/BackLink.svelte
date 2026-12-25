<script lang="ts">
  import { router } from "../lib/router.svelte.ts";
  import Icon from "./Icon.svelte";

  let { href, label }: { href: string; label: string } = $props();
</script>

<a
  class="icon-button"
  {href}
  aria-label={label}
  onclick={(event) => {
    event.preventDefault();
    router.replace(href);
  }}
>
  <Icon name="previous" />
</a>
