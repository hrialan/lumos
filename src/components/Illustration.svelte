<script lang="ts" module>
  export type IllustrationName =
    "privacy" | "empty-album" | "parking" | "locker" | "door-code";
</script>

<script lang="ts">
  // Inline, so that the colours follow the theme: an <img> cannot.
  let { name }: { name: IllustrationName } = $props();
</script>

{#if name === "privacy"}
  <svg aria-hidden="true" viewBox="25 0 140 236" class="privacy">
    <rect class="ink" x="30" y="8" width="130" height="224" rx="26" />
    <rect class="paper" x="37" y="15" width="116" height="210" rx="20" />
    <rect x="47" y="34" width="45" height="45" rx="9" fill="#5f6f86" />
    <rect x="98" y="34" width="45" height="45" rx="9" fill="#3c8a8e" />
    <rect x="47" y="85" width="45" height="45" rx="9" fill="#c49a6c" />
    <rect x="98" y="85" width="45" height="45" rx="9" fill="#d8d5cc" />
    <path class="shackle" d="M70 150v-14a25 25 0 0 1 50 0v14" />
    <rect class="lock" x="55" y="148" width="80" height="62" rx="16" />
    <path class="keyhole" d="M95 172v14" />
  </svg>
{:else if name === "empty-album"}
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
    <rect class="paper" x="26" y="62" width="148" height="90" rx="22" />
    <path class="ring" d="M100 89v36M82 107h36" />
  </svg>
{:else if name === "parking"}
  <svg
    aria-hidden="true"
    viewBox="0 0 128 104"
    class="example"
    preserveAspectRatio="xMidYMid slice"
  >
    <rect width="128" height="104" fill="var(--wall)" /><path
      fill="var(--white)"
      opacity=".85"
      d="M20 9h30v4H20zM82 9h30v4H82z"
    /><path
      fill="var(--white)"
      opacity=".22"
      d="M20 13h30l12 55H6zM82 13h30l14 55H68z"
    /><path fill="var(--floor)" d="M0 68h128v36H0z" /><path
      stroke="var(--white)"
      stroke-width="2.5"
      d="M34 68L16 104M98 68l18 36"
    /><path fill="var(--pillar)" d="M7 0h24v78H7z" /><path
      fill="#232733"
      opacity=".08"
      d="M25 0h6v78h-6z"
    /><rect x="7" y="26" width="24" height="22" fill="var(--sign)" /><text
      x="19"
      y="42.5"
      font-size="15"
      font-weight="800"
      fill="var(--sign-text)"
    >
      B2
    </text>
    <ellipse cx="74" cy="92" rx="37" ry="4" fill="#232733" opacity=".2" /><path
      fill="#232733"
      d="M47 84h12v9q0 1-1 1h-10q-1 0-1-1zM89 84h12v9q0 1-1 1H90q-1 0-1-1z"
    /><path
      fill="var(--blue)"
      d="M43 72q0-7 8-8l5-12q1.5-4 6-4h24q4.5 0 6 4l5 12q8 1 8 8v13q0 3-3 3H46q-3 0-3-3z"
    /><path
      fill="var(--glass)"
      d="M61 52h26q2 0 2.7 2l3.3 9H55l3.3-9q.7-2 2.7-2z"
    /><rect
      x="47"
      y="70"
      width="12"
      height="6"
      rx="3"
      fill="var(--headlight)"
    /><rect
      x="89"
      y="70"
      width="12"
      height="6"
      rx="3"
      fill="var(--headlight)"
    /><rect x="63" y="77" width="22" height="6" rx="1.5" fill="var(--white)" />
  </svg>
{:else if name === "locker"}
  <svg
    aria-hidden="true"
    viewBox="0 0 128 104"
    class="example"
    preserveAspectRatio="xMidYMid slice"
  >
    <rect width="128" height="104" fill="var(--wall)" /><rect
      x="3"
      y="6"
      width="29"
      height="90"
      rx="2"
      fill="var(--locker)"
    /><path
      stroke="#232733"
      stroke-opacity=".28"
      stroke-width="1.6"
      stroke-linecap="round"
      d="M10 15h15M10 19.5h15"
    /><rect
      x="9.5"
      y="28"
      width="16"
      height="12"
      rx="2"
      fill="var(--white)"
    /><text x="17.5" y="37.3" font-size="9.5" font-weight="700" fill="#232733">
      36
    </text><circle cx="26" cy="58" r="1.8" fill="#232733" opacity=".35" /><rect
      x="34"
      y="6"
      width="29"
      height="90"
      rx="2"
      fill="var(--locker)"
    /><path
      stroke="#232733"
      stroke-opacity=".28"
      stroke-width="1.6"
      stroke-linecap="round"
      d="M41 15h15M41 19.5h15"
    /><rect
      x="40.5"
      y="28"
      width="16"
      height="12"
      rx="2"
      fill="var(--white)"
    /><text x="48.5" y="37.3" font-size="9.5" font-weight="700" fill="#232733">
      37
    </text><circle cx="57" cy="58" r="1.8" fill="#232733" opacity=".35" /><rect
      x="65"
      y="6"
      width="29"
      height="90"
      rx="2"
      fill="var(--blue)"
    /><path
      stroke="#232733"
      stroke-opacity=".28"
      stroke-width="1.6"
      stroke-linecap="round"
      d="M72 15h15M72 19.5h15"
    /><rect
      x="71.5"
      y="28"
      width="16"
      height="12"
      rx="2"
      fill="var(--white)"
    /><text x="79.5" y="37.3" font-size="9.5" font-weight="700" fill="#232733">
      38
    </text><rect
      x="96"
      y="6"
      width="29"
      height="90"
      rx="2"
      fill="var(--locker)"
    /><path
      stroke="#232733"
      stroke-opacity=".28"
      stroke-width="1.6"
      stroke-linecap="round"
      d="M103 15h15M103 19.5h15"
    /><rect
      x="102.5"
      y="28"
      width="16"
      height="12"
      rx="2"
      fill="var(--white)"
    /><text x="110.5" y="37.3" font-size="9.5" font-weight="700" fill="#232733">
      39
    </text><circle
      cx="119"
      cy="58"
      r="1.8"
      fill="#232733"
      opacity=".35"
    /><circle cx="88" cy="58" r="3.2" fill="var(--white)" /><path
      stroke="var(--white)"
      stroke-width="1.8"
      d="M88 61v8"
    /><rect
      x="84"
      y="68"
      width="8"
      height="12"
      rx="2.5"
      fill="var(--white)"
    /><path fill="var(--floor)" d="M0 96h128v8H0z" />
  </svg>
{:else}
  <svg
    aria-hidden="true"
    viewBox="0 0 128 104"
    class="example"
    preserveAspectRatio="xMidYMid slice"
  >
    <rect width="128" height="104" fill="var(--wall)" /><path
      fill="var(--door)"
      d="M0 6h56v98H0z"
    /><path
      fill="none"
      stroke="#fff"
      stroke-opacity=".28"
      stroke-width="1.8"
      d="M8 15h38v32H8zM8 57h38v39H8z"
    /><circle cx="50" cy="55" r="3" fill="var(--white)" /><path
      fill="var(--white)"
      d="M56 2h5v102h-5zM0 2h61v4H0z"
    /><path fill="var(--floor)" d="M61 96h67v8H61z" />
    <rect
      x="76"
      y="19"
      width="36"
      height="58"
      rx="6"
      fill="#232733"
      opacity=".12"
    /><rect
      x="75"
      y="17"
      width="36"
      height="58"
      rx="6"
      fill="var(--white)"
    /><rect
      x="80"
      y="22.5"
      width="26"
      height="10"
      rx="2.5"
      fill="#232733"
    /><path
      stroke="var(--blue)"
      stroke-width="2.6"
      stroke-linecap="round"
      stroke-dasharray=".1 5.3"
      d="M85 27.5h17"
    /><circle cx="84.5" cy="40.5" r="3" fill="var(--key)" /><circle
      cx="93"
      cy="40.5"
      r="3"
      fill="var(--key)"
    /><circle cx="101.5" cy="40.5" r="3" fill="var(--key)" /><circle
      cx="84.5"
      cy="49"
      r="3"
      fill="var(--key)"
    /><circle cx="93" cy="49" r="3" fill="var(--key)" /><circle
      cx="101.5"
      cy="49"
      r="3"
      fill="var(--key)"
    /><circle cx="84.5" cy="57.5" r="3" fill="var(--key)" /><circle
      cx="93"
      cy="57.5"
      r="3"
      fill="var(--key)"
    /><circle cx="101.5" cy="57.5" r="3" fill="var(--key)" /><circle
      cx="84.5"
      cy="66"
      r="3"
      fill="var(--key)"
    /><circle cx="93" cy="66" r="3" fill="var(--key)" /><circle
      cx="101.5"
      cy="66"
      r="3"
      fill="var(--blue)"
    />
  </svg>
{/if}

<style>
  svg {
    --outline: #b4b4bb;
    --shade-tone: #c9c9d1;
    --light-tone: #e9e9ee;
    --wall: #f3ebe4;
    --white: #ffffff;
    --floor: #d8cbc0;
    --pillar: #f9f5f2;
    --sign: #3e4a5c;
    --sign-text: #fff;
    --blue: #5b9bd3;
    --glass: #e8f3fa;
    --headlight: #fff;
    --locker: #d9d0c6;
    --door: #3f5f86;
    --key: #e2e5ea;
    display: block;
    max-width: 100%;
    max-height: 100%;
  }

  @media (prefers-color-scheme: dark) {
    svg {
      --outline: #636368;
      --shade-tone: #38383a;
      --light-tone: #48484a;
      --wall: #2a2a31;
      --white: #c2c2c5;
      --floor: #2c282b;
      --pillar: #76767b;
      --sign: #b4bfd1;
      --sign-text: #232733;
      --blue: #6ba3d4;
      --glass: #8fa3bf;
      --headlight: #ffe9bd;
      --locker: #5f5b5c;
      --door: #37547a;
      --key: #565b66;
    }
  }

  .example {
    width: 100%;
    height: 6.5rem;
  }

  .example text {
    text-anchor: middle;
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

  .ink {
    fill: var(--ink);
  }

  .paper {
    fill: var(--paper);
  }

  .shade {
    fill: var(--shade-tone);
  }

  .light {
    fill: var(--light-tone);
  }

  .ring {
    fill: none;
    stroke: var(--blue);
    stroke-width: 7;
    stroke-linecap: round;
  }

  .lock {
    fill: var(--blue);
  }

  .shackle,
  .keyhole {
    fill: none;
    stroke: var(--blue);
    stroke-width: 11;
  }

  .keyhole {
    stroke: var(--paper);
    stroke-width: 9;
    stroke-linecap: round;
  }
</style>
