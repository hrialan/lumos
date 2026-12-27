<script lang="ts">
  import { forgetThumb, thumbUrl } from "../lib/thumbs.ts";

  let {
    bytes,
    rank = 0,
  }: {
    bytes: ArrayBuffer;
    /** Position in a long list: only the first screen is decoded at once. */
    rank?: number;
  } = $props();

  const FIRST_SCREEN = 12;

  let retried = $state(false);
  // Read again after a retry.
  const url = $derived.by(() => {
    void retried;
    return thumbUrl(bytes);
  });

  /** iOS can drop the URLs of an app left in the background. */
  function retry() {
    if (retried) return;
    forgetThumb(bytes, url);
    retried = true;
  }
</script>

<img
  src={url}
  alt=""
  loading={rank < FIRST_SCREEN ? "eager" : "lazy"}
  decoding={rank < FIRST_SCREEN ? "sync" : "async"}
  onerror={retry}
/>

<style>
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
</style>
