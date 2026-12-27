<!-- The icon in one colour, simplified for small sizes. -->
<script lang="ts">
  const id = $props.id();
</script>

<svg aria-hidden="true" viewBox="0 0 16 16">
  <mask {id} maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16">
    <path d="M0 0h16v16H0z" fill="#fff" />
    <circle cx="4.5" cy="5" r="1.8" />
    <path d="M-1 14.5 9 8.5l8 6" fill="none" stroke="#000" stroke-width="1.2" />
  </mask>
  <path
    mask="url(#{id})"
    d="M1 0H8V4H12V8H16V14.4a1 1 0 0 1-1 1H1A1 1 0 0 1 0 14.4V1A1 1 0 0 1 1 0z"
  />
  <path d="M9 1h2v2H9zM13 5h2v2h-2zM14 1h1v1h-1z" />
</svg>

<style>
  svg {
    flex: none;
    width: 1.2em;
    height: 1.2em;
    fill: currentColor;
  }
</style>
