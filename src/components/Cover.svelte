<script lang="ts">
  // A large photo: its thumbnail at once, then its original on top. The
  // thumbnail stays when the original cannot be read or displayed.
  import type { Photo } from "../lib/db.ts";
  import { library } from "../lib/library.svelte.ts";
  import Thumbnail from "./Thumbnail.svelte";

  let { photo }: { photo: Photo } = $props();

  // Depends on the id only: a new note must not reload the image.
  const id = $derived(photo.id);
  let url = $state("");

  $effect(() => {
    let current = true;
    let created = "";
    library.original(id).then(
      ({ bytes, type }) => {
        if (!current) return;
        created = URL.createObjectURL(new Blob([bytes], { type }));
        url = created;
      },
      () => {},
    );
    return () => {
      current = false;
      url = "";
      if (created) URL.revokeObjectURL(created);
    };
  });
</script>

<span>
  <Thumbnail bytes={photo.thumb} />
  {#if url}
    <img src={url} alt="" decoding="async" onerror={() => (url = "")} />
  {/if}
</span>

<style>
  span,
  img {
    position: absolute;
    inset: 0;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
