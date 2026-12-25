<script lang="ts" module>
  const paths = {
    settings:
      "M10 2h4l.6 2.5 2 .9 2.3-1.3 2 3.5-2 1.7.3 2.7-.3 2.7 2 1.7-2 3.5-2.3-1.3-2 .9L14 22h-4l-.6-2.5-2-.9-2.3 1.3-2-3.5 2-1.7-.3-2.7.3-2.7-2-1.7 2-3.5 2.3 1.3 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
    previous: "M15 5l-7 7 7 7",
    next: "M9 5l7 7-7 7",
    camera:
      "M2 9q0-2.5 2.5-2.5H7L9 3.5h6l2 3h2.5Q22 6.5 22 9v9q0 2.5-2.5 2.5h-15Q2 20.5 2 18z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    image:
      "M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3 M3 17l5-5 4 4 5-6 4 4 M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0",
    timer: "M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 8v5l3 2 M10 1h4",
    album: "M3 19V6Q3 4 5 4h5l2 3h7q2 0 2 2v10q0 1-2 1H5q-2 0-2-1z",
    search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5",
    close: "M6 6l12 12M6 18L18 6",
    plus: "M12 4v16M4 12h16",
    share: "M12 15V3l-4 4m4-4l4 4 M7 10H5v11h14V10h-2",
    trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
    edit: "M4 20l1-5L16 4l4 4L9 19z",
    zoom: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5 M10.5 7.5v6 M7.5 10.5h6",
  };
  export type IconName = keyof typeof paths;
</script>

<script lang="ts">
  let { name }: { name: IconName } = $props();
</script>

<svg aria-hidden="true" viewBox="0 0 24 24"><path d={paths[name]} /></svg>

<style>
  svg {
    flex: none;
    width: 1.4rem;
    height: 1.4rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
</style>
