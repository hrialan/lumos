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
    --icon-size: 1.4rem;
    --icon-stroke: 1.9;
    position: relative;
    display: grid;
    flex: none;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    color: var(--action);
  }

  .tile::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: 50%;
    background: color-mix(in srgb, var(--action) 14%, transparent);
  }

  .tile > :global(svg) {
    position: relative;
  }
</style>
