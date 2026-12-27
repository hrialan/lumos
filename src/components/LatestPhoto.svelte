<script lang="ts">
  // The photo just taken is often the one needed, but it can be far down the
  // wall. Lies above the navigation.
  import type { Photo } from "../lib/db.ts";
  import { photoHref } from "../lib/router.svelte.ts";
  import Thumbnail from "./Thumbnail.svelte";

  let { photo, photos }: { photo: Photo; photos: Photo[] } = $props();

  const GAP = 4;
  let link = $state<HTMLElement>();
  let windowHeight = $state(0);
  let windowWidth = $state(0);
  let raised = $state(0);
  let scrolled = $state(0);

  /**
   * Moves up when the first view of the wall has a duration or a reminder at this place.
   * While scrolling, it stays just above the navigation.
   */
  $effect(() => {
    void [photos, windowHeight, windowWidth];
    if (!link) return;
    const own = link.getBoundingClientRect();
    const lowest = own.top + raisedNow();
    let top = lowest;
    const texts = [
      ...document.querySelectorAll(
        ".badge, .countdown > *, .reminder :is(p, button)",
      ),
    ]
      .map((element) => element.getBoundingClientRect())
      .filter(({ left, right }) => right > own.left && left < own.right)
      .sort((a, b) => b.bottom - a.bottom);
    for (const text of texts) {
      const above = text.top + scrollY;
      const below = text.bottom + scrollY;
      if (below + GAP > top && above - GAP < top + own.height) {
        top = above - GAP - own.height;
      }
    }
    raised = lowest - top;
  });

  // Not a dependency of the effect, which writes it.
  const raisedNow = () =>
    parseFloat(link?.style.translate.split(" ")[1] ?? "") * -1 || 0;
</script>

<svelte:window
  bind:innerHeight={windowHeight}
  bind:innerWidth={windowWidth}
  bind:scrollY={scrolled}
/>

<a
  bind:this={link}
  class="floating"
  href={photoHref({ kind: "quick" }, photo.id)}
  style:translate="0 {scrolled > 0 ? 0 : -raised}px"
>
  <span><Thumbnail bytes={photo.thumb} /></span>
  Dernière photo
</a>

<style>
  a {
    position: absolute;
    bottom: calc(100% + 0.375rem);
    left: var(--gutter);
    gap: 0.5rem;
    min-height: 44px;
    padding: 0 0.875rem 0 0.3rem;
    font-size: 0.875rem;
  }

  span {
    width: 2.125rem;
    height: 2.125rem;
    overflow: hidden;
    border-radius: 50%;
  }
</style>
