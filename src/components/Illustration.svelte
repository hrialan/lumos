<script lang="ts" module>
  export type IllustrationName =
    "concept" | "privacy" | "empty-photos" | "empty-album";
</script>

<script lang="ts">
  // Inline, so that the colours follow the theme: an <img> cannot.
  let { name }: { name: IllustrationName } = $props();
</script>

{#if name === "concept"}
  <svg aria-hidden="true" viewBox="0 0 350 310" class="concept">
    <!-- A photo, one about to go, and the trace of one already erased. -->
    <rect
      class="trace"
      width="128"
      height="128"
      rx="22"
      transform="translate(212 12) rotate(9 64 64)"
    />
    <g class="fading" transform="translate(164 132) rotate(6 78 78)">
      <rect class="frame" width="156" height="156" rx="22" />
      <rect x="5" y="5" width="146" height="146" rx="17" fill="#c49a6c" />
      <g transform="rotate(-5 78 78)">
        <rect x="28" y="28" width="100" height="100" rx="4" fill="#fffdf7" />
        <path
          d="M58 57q20-17 40 0M66 67q12-10 24 0M78 77v.01"
          fill="none"
          stroke="#2c2c2e"
          stroke-width="5"
          stroke-linecap="round"
        />
        <path
          d="M52 98h52M60 111h36"
          stroke="#b9b5aa"
          stroke-width="5"
          stroke-linecap="round"
        />
      </g>
    </g>
    <g transform="translate(16 48) rotate(-7 102 102)">
      <rect class="frame" width="204" height="204" rx="22" />
      <svg x="5" y="5" width="194" height="194" viewBox="0 0 200 200">
        <clipPath id="parking">
          <rect width="200" height="200" rx="17" />
        </clipPath>
        <g clip-path="url(#parking)">
          <path d="M0 0h200v200H0z" fill="#5f6f86" />
          <path d="M0 138 200 112v88H0z" fill="#465266" />
          <path
            d="M20 200 62 131l9-1-23 70zM196 200l-46-81 9-1 41 60z"
            fill="#e8ecf2"
          />
          <path d="M66 0h72v150H66z" fill="#dfe5ee" />
          <path d="M124 0h14v150h-14z" fill="#b4c0d1" />
          <path d="M66 44h72v56H66z" fill="#1f4fbf" />
          <path d="M124 44h14v56h-14z" fill="#173d97" />
          <text x="95" y="83" font-size="30">B2</text>
          <rect
            x="10"
            y="164"
            width="54"
            height="26"
            rx="13"
            fill="#141416"
            fill-opacity=".78"
          />
          <path
            d="M31 177a6 6 0 1 1-12 0 6 6 0 1 1 12 0z M25 173.500v3.500l2.300 1.400"
            fill="none"
            stroke="#fff"
            stroke-width="1.700"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <text x="47" y="182" font-size="14">2 j</text>
        </g>
      </svg>
    </g>
  </svg>
{:else if name === "privacy"}
  <svg aria-hidden="true" viewBox="25 0 140 236" class="privacy">
    <rect class="ink" x="30" y="8" width="130" height="224" rx="26" />
    <rect class="surface" x="37" y="15" width="116" height="210" rx="20" />
    <rect x="47" y="34" width="45" height="45" rx="9" fill="#5f6f86" />
    <rect x="98" y="34" width="45" height="45" rx="9" fill="#3c8a8e" />
    <rect x="47" y="85" width="45" height="45" rx="9" fill="#c49a6c" />
    <rect x="98" y="85" width="45" height="45" rx="9" fill="#d8d5cc" />
    <path class="shackle" d="M70 150v-14a25 25 0 0 1 50 0v14" />
    <rect class="lock" x="55" y="148" width="80" height="62" rx="16" />
    <path class="keyhole" d="M95 172v14" />
  </svg>
{:else if name === "empty-photos"}
  <svg aria-hidden="true" viewBox="0 0 220 170" class="empty">
    <rect
      class="trace"
      x="118"
      y="26"
      width="76"
      height="76"
      rx="16"
      transform="rotate(10 156 64)"
    />
    <rect class="shade" x="26" y="54" width="148" height="104" rx="26" />
    <path class="light" d="M66 54l9-14q4-6 11-6h28q7 0 11 6l9 14z" />
    <rect class="surface" x="26" y="50" width="148" height="102" rx="26" />
    <circle class="ink" cx="100" cy="101" r="35" />
    <path class="ring" d="M100 77a24 24 0 1 1-24 24" />
    <circle class="surface" cx="100" cy="101" r="10" />
    <circle class="accent" cx="153" cy="71" r="5" />
  </svg>
{:else}
  <svg aria-hidden="true" viewBox="0 0 220 170" class="empty">
    <rect
      class="trace"
      x="122"
      y="16"
      width="70"
      height="70"
      rx="16"
      transform="rotate(10 157 51)"
    />
    <path class="shade" d="M66 34h68a8 8 0 0 1 8 8v14H58V42a8 8 0 0 1 8-8z" />
    <path
      class="light"
      d="M50 48h100a10 10 0 0 1 10 10v14H40V58a10 10 0 0 1 10-10z"
    />
    <rect class="shade" x="26" y="66" width="148" height="92" rx="22" />
    <rect class="surface" x="26" y="62" width="148" height="90" rx="22" />
    <path class="ring" d="M100 89v36M82 107h36" />
  </svg>
{/if}

<style>
  svg {
    --outline: #b4b4bb;
    --shade: #c9c9d1;
    --light: #e9e9ee;
    display: block;
    max-width: 100%;
    max-height: 100%;
  }

  @media (prefers-color-scheme: dark) {
    svg {
      --outline: #636368;
      --shade: #38383a;
      --light: #48484a;
    }
  }

  .concept {
    width: 21.875rem;
  }

  .privacy {
    height: 14.75rem;
  }

  .empty {
    width: 13.75rem;
  }

  .trace {
    fill: none;
    stroke: var(--outline);
    stroke-width: 3;
    stroke-dasharray: 7 7;
  }

  .fading {
    opacity: 0.5;
  }

  .frame {
    fill: #fff;
    filter: drop-shadow(0 6px 10px rgb(0 0 0 / 18%));
  }

  text {
    fill: #fff;
    font-weight: 700;
    text-anchor: middle;
  }

  .ink {
    fill: var(--ink);
  }

  .surface {
    fill: var(--surface);
  }

  .shade {
    fill: var(--shade);
  }

  .light {
    fill: var(--light);
  }

  .accent {
    fill: var(--accent);
  }

  .ring {
    fill: none;
    stroke: var(--accent);
    stroke-width: 7;
    stroke-linecap: round;
  }

  .lock {
    fill: var(--privacy);
  }

  .shackle,
  .keyhole {
    fill: none;
    stroke: var(--privacy);
    stroke-width: 11;
  }

  .keyhole {
    stroke: var(--surface);
    stroke-width: 9;
    stroke-linecap: round;
  }
</style>
