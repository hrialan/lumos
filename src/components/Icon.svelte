<script lang="ts" module>
  const paths = {
    settings:
      "M4 7.5h9.5M18.5 7.5H20M4 16.5h1.5M10.5 16.5H20 M18.5 7.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z M10.5 16.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z",
    help: "M21.2 12a9.2 9.2 0 1 1-18.4 0 9.2 9.2 0 1 1 18.4 0z M9.4 9.4a2.7 2.7 0 1 1 3.9 2.4c-.9.5-1.3 1-1.3 1.9",
    lock: "M7.8 10.5h8.4a2.8 2.8 0 0 1 2.8 2.8v4.4a2.8 2.8 0 0 1-2.8 2.8H7.8A2.8 2.8 0 0 1 5 17.7v-4.4a2.8 2.8 0 0 1 2.8-2.8z M8 10.5V7.6a4 4 0 0 1 8 0v2.9",
    photos: "M4 3.8h16v10H4z M4 16.7h6.4v3.8H4z M13.6 16.7H20v3.8h-6.4z",
    albums:
      "M6 9h12a3 3 0 0 1 3 3v5.6a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z M5.4 6h13.2M7.8 3.2h8.4",
    camera:
      "M3 9.2a2.7 2.7 0 0 1 2.7-2.7h1.5c.6 0 1.1-.3 1.4-.8l.7-1.1c.4-.6 1-.9 1.7-.9h2c.7 0 1.3.3 1.7.9l.7 1.1c.3.5.8.8 1.4.8h1.5A2.7 2.7 0 0 1 21 9.2v8.1a2.7 2.7 0 0 1-2.7 2.7H5.7A2.7 2.7 0 0 1 3 17.3z M15.9 13a3.9 3.9 0 1 1-7.8 0 3.9 3.9 0 1 1 7.8 0z",
    import:
      "M20.8 11.5v5.7a3.6 3.6 0 0 1-3.6 3.6H6.8a3.6 3.6 0 0 1-3.6-3.6V6.8a3.6 3.6 0 0 1 3.6-3.6h5.7 M3.6 17.2l4.2-4.3 4 4 2.8-2.7 5.4 5.2 M18.3 2.6v6.4M15.1 5.8h6.4",
    timer:
      "M21.2 12a9.2 9.2 0 1 1-18.4 0 9.2 9.2 0 1 1 18.4 0z M12 6.8V12l3.4 2.1",
    folder:
      "M3 17.5v-11A2.5 2.5 0 0 1 5.5 4h3.7c.7 0 1.3.3 1.8.8L12.5 6.5h6A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z",
    share:
      "M12 15V3.2M8 6.9l4-3.9 4 3.9 M8 10H6.8A1.8 1.8 0 0 0 5 11.8v7.4A1.8 1.8 0 0 0 6.8 21h10.4a1.8 1.8 0 0 0 1.8-1.8v-7.4a1.8 1.8 0 0 0-1.8-1.8H16",
    trash:
      "M4 6.5h16M9 6.3V4.8c0-.9.7-1.6 1.6-1.6h2.8c.9 0 1.6.7 1.6 1.6v1.5M6 6.5l.8 12.3A2.2 2.2 0 0 0 9 20.9h6a2.2 2.2 0 0 0 2.2-2.1L18 6.5",
    search: "M17.6 10.6a7 7 0 1 1-14 0 7 7 0 1 1 14 0z M15.8 15.8l5 5",
    zoom: "M17.6 10.6a7 7 0 1 1-14 0 7 7 0 1 1 14 0z M15.8 15.8l5 5M10.6 7.8v5.6M7.8 10.6h5.6",
    edit: "M4.5 19.5l.8-4L16 4.8a2.2 2.2 0 0 1 3.2 3.2L8.5 18.7z",
    install:
      "M7.8 3.2h8.4a4.6 4.6 0 0 1 4.6 4.6v8.4a4.6 4.6 0 0 1-4.6 4.6H7.8a4.6 4.6 0 0 1-4.6-4.6V7.8a4.6 4.6 0 0 1 4.6-4.6z M12 8v8M8 12h8",
    offline:
      "M7 18.5a4.3 4.3 0 0 1-.6-8.5 6 6 0 0 1 9.8-2.5M19 10.5a4.2 4.2 0 0 1-2 8h-6 M4 3.5l16 17",
    person: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0z M4.5 20.5a7.5 7.5 0 0 1 15 0",
    grow: "M4 14v6h6M20 10V4h-6M4 20l6.5-6.5M20 4l-6.5 6.5",
    first: "M4 4.5h16M12 20V9M7.5 13.5L12 9l4.5 4.5",
    previous: "M14.8 4.8l-7.2 7.2 7.2 7.2",
    next: "M9 5l7 7-7 7",
    plus: "M12 4.5v15M4.5 12h15",
    close: "M6 6l12 12M6 18L18 6",
    more: "",
    menu: "",
  };
  export type IconName = keyof typeof paths;

  /** Drawn with a thicker stroke. */
  const dots: Partial<Record<IconName, string>> = {
    help: "M12 16.9v.01",
    more: "M5.5 12h.01M12 12h.01M18.5 12h.01",
    menu: "M12 5.5v.01M12 12v.01M12 18.5v.01",
  };
</script>

<script lang="ts">
  // A parent sets the size and weight with --icon-size and --icon-stroke.
  let { name }: { name: IconName } = $props();
</script>

<svg aria-hidden="true" viewBox="0 0 24 24">
  <path d={paths[name]} />
  {#if dots[name]}<path class="dots" d={dots[name]} />{/if}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    width: var(--icon-size, 1.45rem);
    height: var(--icon-size, 1.45rem);
    fill: none;
    stroke: currentColor;
    stroke-width: var(--icon-stroke, 1.8);
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .dots {
    stroke-width: 2.7;
  }
</style>
