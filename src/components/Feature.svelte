<script lang="ts">
  import Icon, { type IconName } from "./Icon.svelte";

  let {
    icon,
    title,
    text,
    tone = "accent",
  }: {
    icon: IconName;
    title: string;
    text: string;
    tone?: "accent" | "neutral" | "privacy" | "padlock";
  } = $props();
</script>

<div class="feature">
  <span class={["tile", tone]}><Icon name={icon} /></span>
  <p>
    <strong>{title}</strong>
    <span class="muted small">{text}</span>
  </p>
</div>

<style>
  .feature {
    display: flex;
    align-items: flex-start;
    gap: 1rem;
  }

  p {
    display: grid;
    gap: 2px;
  }

  .tile {
    --icon-size: 1.5rem;
    display: grid;
    flex: none;
    place-items: center;
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 0.8rem;
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .neutral {
    background: var(--fill);
    color: var(--ink);
  }

  .privacy {
    background: var(--privacy-soft);
    color: var(--privacy);
  }

  .padlock {
    --icon-size: 1.7rem;
    --icon-stroke: 1.9;
    width: 3rem;
    height: 3rem;
    background: #1b7a3d;
    color: #fff;
  }
</style>
