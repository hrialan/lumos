<script lang="ts" module>
  import { motes, RADIUS } from "../lib/orb.ts";

  const all = motes();
  // The sequence plays once per page load.
  let played = false;
</script>

<script lang="ts">
  // What Lumos does, as a drawing: an orb of light, the time it has left around
  // it, and the motes it turns into. With `live`, the time runs out, the orb
  // dissolves and comes back, once.
  import { tick } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import { formatCountdown } from "../lib/format.ts";
  import { library } from "../lib/library.svelte.ts";

  let { live = false }: { live?: boolean } = $props();

  const id = $props.id();
  // "3 jours": the number is written larger than its unit.
  const [amount, unit] = $derived(
    formatCountdown(library.quickDuration, 0).split(/\s/),
  );
  let drawing = $state<SVGSVGElement>();
  let playing = $state(false);

  // Plays the sequence, then removes what only it needs.
  $effect(() => {
    if (!live || played || prefersReducedMotion.current) return;
    played = true;
    playing = true;
    void tick()
      .then(() => drawing?.getAnimations({ subtree: true }) ?? [])
      .then((list) => Promise.allSettled(list.map(({ finished }) => finished)))
      .then(() => (playing = false));
  });
</script>

<svg
  bind:this={drawing}
  class={["orb", { playing }]}
  aria-hidden="true"
  viewBox="0 0 400 400"
>
  <defs>
    <radialGradient id="{id}-halo">
      <stop class="halo" offset=".3" stop-opacity=".5" />
      <stop class="halo" offset=".62" stop-opacity=".14" />
      <stop class="halo" offset="1" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="{id}-body" cx=".64" cy=".3" r=".82">
      <stop class="light" offset="0" />
      <stop class="middle" offset=".42" />
      <stop class="deep" offset="1" />
    </radialGradient>
    <linearGradient
      id="{id}-motes"
      gradientUnits="userSpaceOnUse"
      x1="-60"
      y1="60"
      x2="130"
      y2="-130"
    >
      <stop class="near" offset="0" />
      <stop class="near" offset=".55" />
      <stop class="far" offset="1" />
    </linearGradient>
    <linearGradient
      id="{id}-ring"
      gradientUnits="userSpaceOnUse"
      x1="118"
      y1="118"
      x2="-60"
      y2="-118"
    >
      <stop class="far" offset="0" />
      <stop class="middle" offset="1" />
    </linearGradient>
    <linearGradient
      id="{id}-fray"
      gradientUnits="userSpaceOnUse"
      x1="14"
      y1="-14"
      x2="50"
      y2="-50"
    >
      <stop offset="0" stop-color="#fff" />
      <stop offset="1" stop-color="#000" />
    </linearGradient>
    <mask
      id="{id}-mask"
      maskUnits="userSpaceOnUse"
      x="-100"
      y="-100"
      width="200"
      height="200"
    >
      <path d="M-100-100h200v200h-200z" fill="url(#{id}-fray)" />
    </mask>
  </defs>
  <g transform="translate(200 200)">
    <circle r="198" fill="url(#{id}-halo)" />
    <circle class="track" r="118" />
    <circle
      class="ring"
      r="118"
      pathLength="100"
      stroke="url(#{id}-ring)"
      stroke-dasharray="75 100"
    />
    <g mask="url(#{id}-mask)">
      <circle class="body" r={RADIUS} fill="url(#{id}-body)" />
    </g>
    <g fill="url(#{id}-motes)">
      {#each all as { x, y, size, inside, rank }, i (i)}
        {#if !inside || playing}
          <circle
            class={["mote", { inside }]}
            cx={x}
            cy={y}
            r={size}
            style:--delay="{rank * 0.9}s"
            style:--x="{50 + ((i * 37) % 40)}px"
            style:--y="{-50 - ((i * 53) % 40)}px"
          />
        {/if}
      {/each}
    </g>
    <g class="time">
      <text class="amount" x="-8" y="22">{amount}</text>
      <text class="unit" x="-8" y="48">{unit}</text>
    </g>
  </g>
</svg>

<style>
  svg {
    --light: #7cc4ff;
    --middle: #2f7bf6;
    --deep: #1a2fb0;
    --near: #3f8dfb;
    --far: #18a9d6;
    --halo: #8dbcff;
    display: block;
    width: 100%;
    height: 100%;
    overflow: visible;
  }

  @media (prefers-color-scheme: dark) {
    svg {
      --light: #a5dcff;
      --middle: #3f84ff;
      --deep: #1b2a9c;
      --near: #a5dcff;
      --far: #7ff0e0;
      --halo: #2c62e8;
    }
  }

  .light {
    stop-color: var(--light);
  }

  .middle {
    stop-color: var(--middle);
  }

  .deep {
    stop-color: var(--deep);
  }

  .near {
    stop-color: var(--near);
  }

  .far {
    stop-color: var(--far);
  }

  .halo {
    stop-color: var(--halo);
  }

  .track,
  .ring {
    fill: none;
    stroke-width: 5;
    stroke-linecap: round;
  }

  .track {
    stroke: var(--middle);
    stroke-width: 1.5;
    opacity: 0.22;
  }

  .time {
    fill: #fff;
    font-family: var(--display);
    font-weight: 700;
    text-anchor: middle;
  }

  .amount {
    font-size: 78px;
    letter-spacing: -0.04em;
  }

  .unit {
    font-size: 22px;
    font-weight: 600;
  }

  /* 7 s, and 0.9 s at most of delay: everything stops within 10 s. */
  .playing :is(.ring, .body, .time) {
    animation: ring 7.5s linear both;
  }

  .playing .body {
    animation-name: body;
  }

  .playing .time {
    animation-name: body;
  }

  .playing .mote {
    animation: mote 6.6s var(--delay) ease-in-out both;
  }

  .playing .inside {
    animation-name: inside;
  }

  @keyframes ring {
    0%,
    6% {
      stroke-dashoffset: 0;
      opacity: 1;
    }
    34% {
      stroke-dashoffset: 75;
      opacity: 1;
    }
    35%,
    68% {
      stroke-dashoffset: 75;
      opacity: 0;
    }
    69% {
      stroke-dashoffset: 75;
      opacity: 1;
    }
    88%,
    100% {
      stroke-dashoffset: 0;
      opacity: 1;
    }
  }

  @keyframes body {
    0%,
    34% {
      opacity: 1;
    }
    42%,
    74% {
      opacity: 0;
    }
    86%,
    100% {
      opacity: 1;
    }
  }

  @keyframes mote {
    0%,
    34% {
      transform: none;
      opacity: 1;
    }
    56% {
      transform: translate(var(--x), var(--y));
      opacity: 0;
    }
    57%,
    64% {
      transform: none;
      opacity: 0;
    }
    82%,
    100% {
      transform: none;
      opacity: 1;
    }
  }

  @keyframes inside {
    0%,
    30% {
      transform: none;
      opacity: 0;
    }
    36%,
    40% {
      transform: none;
      opacity: 1;
    }
    62% {
      transform: translate(var(--x), var(--y));
      opacity: 0;
    }
    63%,
    68% {
      transform: none;
      opacity: 0;
    }
    82% {
      transform: none;
      opacity: 1;
    }
    94%,
    100% {
      transform: none;
      opacity: 0;
    }
  }
</style>
