<script lang="ts">
  let { bytes }: { bytes: ArrayBuffer } = $props();

  let url = $state("");
  // Before the first render, and decoded with it: no blank frame.
  $effect.pre(() => {
    const created = URL.createObjectURL(
      new Blob([bytes], { type: "image/jpeg" }),
    );
    url = created;
    return () => URL.revokeObjectURL(created);
  });
</script>

{#if url}<img src={url} alt="" decoding="sync" />{/if}

<style>
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
