<script lang="ts" module>
  export type IllustrationName =
    "privacy" | "empty-album" | "parking" | "locker" | "door-code";
</script>

<script lang="ts">
  // Plain shapes, where the one that matters is lit. Inline, so that the
  // colours follow the theme: an <img> cannot.
  let { name }: { name: IllustrationName } = $props();

  const id = $props.id();
  const lit = `url(#${id})`;
</script>

<svg
  aria-hidden="true"
  class={name}
  viewBox={{
    privacy: "0 0 200 240",
    "empty-album": "0 0 220 170",
    parking: "0 0 128 104",
    locker: "0 0 128 104",
    "door-code": "0 0 128 104",
  }[name]}
>
  <linearGradient {id} x1="1" y1="0" x2="0" y2="1">
    <stop class="light" offset="0" />
    <stop class="middle" offset=".55" />
    <stop class="deep" offset="1" />
  </linearGradient>
  {#if name === "privacy"}
    <!-- The orb stays inside the device. -->
    <rect class="shape" x="35" y="6" width="130" height="228" rx="34" />
    <circle class="ring" cx="100" cy="120" r="52" />
    <circle class="ring" cx="100" cy="120" r="78" clip-path="inset(0 13px)" />
    <circle cx="100" cy="120" r="34" fill={lit} />
    <circle class="point" cx="100" cy="113" r="8" />
    <path class="keyhole" d="M100 116v15" />
    <rect class="outline" x="35" y="6" width="130" height="228" rx="34" />
    <path class="line" d="M88 22h24" />
  {:else if name === "empty-album"}
    <rect
      class="shape"
      x="62"
      y="34"
      width="96"
      height="96"
      rx="26"
      transform="rotate(-22 60 170)"
    />
    <rect
      class="shape"
      x="62"
      y="34"
      width="96"
      height="96"
      rx="26"
      transform="rotate(22 160 170)"
    />
    <rect x="62" y="38" width="96" height="96" rx="26" fill={lit} />
    <path class="plus" d="M110 68v36M92 86h36" />
  {:else if name === "parking"}
    {#each [0, 1, 2, 3] as i (i)}
      <rect
        class="shape"
        x={17 + i * 25}
        y="24"
        width="19"
        height="56"
        rx="9.5"
        style:fill={i === 2 ? lit : undefined}
      />
    {/each}
    <circle class="point" cx="76.5" cy="37" r="4" />
  {:else if name === "locker"}
    {#each [0, 1, 2, 3, 4, 5] as i (i)}
      <rect
        class="shape"
        x={22 + (i % 3) * 30}
        y={22 + Math.floor(i / 3) * 32}
        width="24"
        height="26"
        rx="7"
        style:fill={i === 1 ? lit : undefined}
      />
    {/each}
    <circle class="point" cx="70" cy="35" r="3" />
  {:else}
    {#each [0, 1, 2, 3, 4, 5, 6, 7, 8] as i (i)}
      <circle
        class="shape"
        cx={40 + (i % 3) * 24}
        cy={28 + Math.floor(i / 3) * 24}
        r="9"
        style:fill={[1, 3, 8].includes(i) ? lit : undefined}
      />
    {/each}
  {/if}
</svg>

<style>
  svg {
    --light: #7cc4ff;
    --middle: #2f7bf6;
    --deep: #1f3cc4;
    --shape: rgb(47 123 246 / 17%);
    display: block;
    max-width: 100%;
    max-height: 100%;
  }

  @media (prefers-color-scheme: dark) {
    svg {
      --light: #a5dcff;
      --middle: #4b8dff;
      --deep: #2a44cf;
      --shape: rgb(127 176 255 / 17%);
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

  .shape {
    fill: var(--shape);
  }

  .point {
    fill: #fff;
  }

  .ring,
  .outline,
  .line,
  .keyhole,
  .plus {
    fill: none;
    stroke: var(--middle);
    stroke-width: 2;
    stroke-linecap: round;
  }

  .ring {
    opacity: 0.4;
  }

  .outline {
    stroke-width: 4;
  }

  .line {
    stroke-width: 5;
  }

  .keyhole,
  .plus {
    stroke: #fff;
    stroke-width: 7;
  }

  .keyhole {
    stroke-width: 6;
  }

  .parking,
  .locker,
  .door-code {
    width: 100%;
    height: var(--example-height, 6.5rem);
    background: var(--fill);
  }

  .privacy {
    height: 14.75rem;
  }

  .empty-album {
    width: 13.75rem;
  }
</style>
