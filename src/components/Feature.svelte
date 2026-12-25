<script lang="ts">
  import Icon, { type IconName } from "./Icon.svelte";

  let { icon, title, text }: { icon: IconName; title: string; text: string } =
    $props();
</script>

<div class="feature">
  <span class="tile"><Icon name={icon} /></span>
  <p>
    <strong>{title}</strong>
    <span class="muted small">{text}</span>
  </p>
</div>

<style>
  .feature {
    display: flex;
    align-items: center;
    gap: 0.875rem;
  }

  p {
    display: grid;
    gap: 1px;
  }

  .tile {
    --icon-size: 1.8rem;
    --icon-stroke: 1.7;
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
  }

  /* A square of the "soon" colour, like the erased ones. */
  .tile::before {
    content: "";
    position: absolute;
    right: 1px;
    bottom: 1px;
    width: 1.6rem;
    height: 1.6rem;
    border-radius: 5px;
    background: var(--soon);
  }

  .tile > :global(svg) {
    position: relative;
  }

  @media (prefers-color-scheme: dark) {
    .tile::before {
      opacity: 0.42;
    }
  }
</style>
