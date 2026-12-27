<script lang="ts" module>
  // The sequence plays once per page load.
  let played = false;
</script>

<script lang="ts">
  // A chalet at sunset, or at night, whose bottom right corner has started to go in squares.
  // With `live`, it counts down, breaks into squares and comes back, once.
  import type { Snippet } from "svelte";
  import type { Attachment } from "svelte/attachments";
  import { prefersReducedMotion } from "svelte/motion";
  import { drawSquare, snapshot } from "../lib/erase.ts";

  let { live = false, children }: { live?: boolean; children?: Snippet } =
    $props();

  const COLUMNS = 13;
  /** What is left of a square, by distance to the corner. */
  const LEFT = [0, 0.3, 0.6, 0.86];

  /** Snow falls during the sequence: position, size and pace of each flake. */
  const FLAKES = Array.from({ length: 22 }, (_, i) => ({
    left: (i * 61) % 100,
    size: 3 + ((i * 5) % 4),
    delay: ((i * 7) % 10) * 0.12,
    drift: ((i * 13) % 9) - 4,
  }));

  const clipId = $props.id();
  let width = $state(0);
  let height = $state(0);
  let frame = $state<HTMLElement>();
  let image = $state<HTMLImageElement>();
  let picture = $state.raw<HTMLCanvasElement | null>(null);

  const side = $derived(width / COLUMNS);
  const squares = $derived.by(() => {
    if (!side) return [];
    const rows = Math.ceil(height / side);
    return Array.from({ length: COLUMNS * rows }, (_, i) => {
      const column = i % COLUMNS;
      const row = Math.floor(i / COLUMNS);
      const distance = COLUMNS - 1 - column + row;
      return {
        left: column * side,
        // Counted from the bottom, where the corner is.
        top: height - (row + 1) * side,
        distance,
        scale: LEFT[distance] ?? 1,
        // Irregular, but the same at every visit.
        delay: distance * 0.045 + ((i * 37) % 7) * 0.02,
      };
    });
  });

  /** The squares that are left: whole ones overlap to hide their joints. */
  const outline = $derived(
    squares
      .filter(({ scale }) => scale)
      .map(({ left, top, scale }) => {
        const size = scale === 1 ? side + 0.5 : side * scale;
        const inset = scale === 1 ? 0 : (side - size) / 2;
        return `M${left + inset} ${top + inset}h${size}v${size}h${-size}z`;
      })
      .join(""),
  );

  function play() {
    if (!live || played || prefersReducedMotion.current || !image) return;
    played = true;
    picture = snapshot(image);
  }

  // Once the squares are in the page, waits for the end of their animation.
  $effect(() => {
    if (!picture || !frame) return;
    let current = true;
    const animations = frame.getAnimations({ subtree: true });
    void Promise.allSettled(animations.map(({ finished }) => finished)).then(
      () => {
        if (current) picture = null;
      },
    );
    return () => (current = false);
  });

  function draw(left: number, top: number): Attachment<HTMLCanvasElement> {
    return (canvas) => {
      if (!picture) return;
      const density = picture.width / width;
      drawSquare(canvas, picture, {
        left: left * density,
        top: top * density,
        width: side * density,
        height: side * density,
      });
    };
  }
</script>

<div
  class={["chalet", { playing: picture }]}
  bind:this={frame}
  bind:clientWidth={width}
  bind:clientHeight={height}
>
  <svg width="0" height="0" aria-hidden="true">
    <clipPath id={clipId}><path d={outline} /></clipPath>
  </svg>
  <picture style:clip-path="url(#{clipId})">
    <source srcset="chalet-night.webp" media="(prefers-color-scheme: dark)" />
    <img bind:this={image} src="chalet-day.webp" alt="" onload={play} />
  </picture>
  {#if picture}
    {#each squares as { left, top, scale, delay, distance }, i (i)}
      {#if distance}
        <canvas
          {@attach draw(left, top)}
          style:left="{left}px"
          style:top="{top}px"
          style:width="{side + 0.5}px"
          style:height="{side + 0.5}px"
          style:--scale={scale}
          style:--delay="{delay}s"
        ></canvas>
      {/if}
    {/each}
    {#each FLAKES as { left, size, delay, drift }, i (i)}
      <i
        style:left="{left}%"
        style:width="{size}px"
        style:height="{size}px"
        style:--delay="{delay}s"
        style:--fall="{height}px"
        style:--drift="{drift * 8}px"
      ></i>
    {/each}
  {/if}
  {#if children}
    <div class="text">
      <span>S’efface dans</span>
      <!-- Only the first is read: the others belong to the sequence. -->
      <b>3&nbsp;mois</b>
      {#if picture}
        <b aria-hidden="true">2&nbsp;mois</b>
        <b aria-hidden="true">1&nbsp;mois</b>
      {/if}
      {@render children()}
    </div>
  {/if}
</div>

<style>
  .chalet {
    position: relative;
    overflow: hidden;
  }

  svg {
    position: absolute;
  }

  picture {
    position: absolute;
    inset: 0;
  }

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 50% 100%; /* the text lies on the snow */
  }

  canvas {
    position: absolute;
    transform: scale(var(--scale));
  }

  .text {
    position: absolute;
    bottom: 0.8rem;
    left: 1rem;
    display: grid;
    color: var(--ink);
    font-weight: 600;
    /* On a short screen, the first line lies on the trees. */
    text-shadow:
      0 0 3px var(--paper),
      0 0 10px var(--paper),
      0 0 18px var(--paper);
  }

  b {
    font-family: var(--display);
    grid-area: 2 / 1;
    margin-left: -0.05em;
    font-size: min(4.5rem, 18.5vw);
    font-weight: 700;
    letter-spacing: -0.045em;
    line-height: 1;
    white-space: nowrap;
  }

  /* 8 s, and 1.4 s at most of delay: everything stops within 10 s. */
  i {
    position: absolute;
    top: -8px;
    border-radius: 50%;
    background: #fff;
    animation: snow 6.5s var(--delay) linear both;
  }

  .playing canvas {
    animation: dust 8s var(--delay) both;
  }

  .playing picture {
    animation: whole 8s both;
  }

  .playing .text {
    animation: text 8s both;
  }

  .playing b {
    animation: three 8s both;
  }

  .playing b:nth-of-type(2) {
    animation-name: two;
  }

  .playing b:nth-of-type(3) {
    animation-name: one;
  }

  @keyframes snow {
    0% {
      transform: none;
      opacity: 0;
    }
    10%,
    70% {
      opacity: 0.9;
    }
    100% {
      transform: translate(var(--drift), var(--fall));
      opacity: 0;
    }
  }

  @keyframes dust {
    0%,
    36% {
      transform: scale(var(--scale));
      opacity: 1;
    }
    44%,
    54% {
      transform: scale(0);
      opacity: 0;
    }
    63%,
    100% {
      transform: scale(var(--scale));
      opacity: 1;
    }
  }

  @keyframes whole {
    0%,
    35.9% {
      opacity: 1;
    }
    36%,
    90% {
      opacity: 0;
    }
    91%,
    100% {
      opacity: 1;
    }
  }

  @keyframes text {
    0%,
    34% {
      opacity: 1;
    }
    38%,
    80% {
      opacity: 0;
    }
    88%,
    100% {
      opacity: 1;
    }
  }

  @keyframes three {
    0%,
    14% {
      transform: none;
      opacity: 1;
    }
    16%,
    50% {
      transform: translateY(-12px);
      opacity: 0;
    }
    51%,
    100% {
      transform: none;
      opacity: 1;
    }
  }

  @keyframes two {
    0%,
    14% {
      transform: translateY(12px);
      opacity: 0;
    }
    17%,
    23% {
      transform: none;
      opacity: 1;
    }
    25%,
    100% {
      transform: translateY(-12px);
      opacity: 0;
    }
  }

  @keyframes one {
    0%,
    23% {
      transform: translateY(12px);
      opacity: 0;
    }
    26%,
    48% {
      transform: none;
      opacity: 1;
    }
    50%,
    100% {
      opacity: 0;
    }
  }
</style>
