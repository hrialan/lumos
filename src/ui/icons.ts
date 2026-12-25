const paths = {
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 5 2.2c-1 .9-2 1.1-2 2.8 M12 17h.01",
  settings:
    "M10 2h4l.6 2.5 2 .9 2.3-1.3 2 3.5-2 1.7.3 2.7-.3 2.7 2 1.7-2 3.5-2.3-1.3-2 .9L14 22h-4l-.6-2.5-2-.9-2.3 1.3-2-3.5 2-1.7-.3-2.7.3-2.7-2-1.7 2-3.5 2.3 1.3 2-.9z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0",
  next: "M9 5l7 7-7 7",
  lock: "M7 10V7a5 5 0 0 1 10 0v3 M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2 M12 14v3",
  camera:
    "M2 9q0-2.5 2.5-2.5H7L9 3.5h6l2 3h2.5Q22 6.5 22 9v9q0 2.5-2.5 2.5h-15Q2 20.5 2 18z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
  image:
    "M6 3H18Q21 3 21 6V18Q21 21 18 21H6Q3 21 3 18V6Q3 3 6 3 M3 17l5-5 4 4 5-6 4 4 M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0",
  timer: "M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 8v5l3 2 M10 1h4",
  photos: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  album: "M3 19V6Q3 4 5 4h5l2 3h7q2 0 2 2v10q0 1-2 1H5q-2 0-2-1z",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0 M16 16l5 5",
  sort: "M3 8h4m4 0h10M3 16h10m4 0h4 M11 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  down: "M6 9l6 6 6-6",
  close: "M6 6l12 12M6 18L18 6",
  plus: "M12 4v16M4 12h16",
  back: "M20 12H4l7-7 M4 12l7 7",
  download: "M12 3v12l5-5M12 15l-5-5M3 15v5h18v-5",
  trash: "M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7",
  more: "M5 12h.2M12 12h.2M19 12h.2",
  check: "M4 12l5 5L20 6",
  flip: "M3 10a9 9 0 0 1 16-4l2 3V3m0 6h-6M21 14a9 9 0 0 1-16 4l-2-3v6m0-6h6",
};
export function icon(name: string | undefined) {
  const path =
    name && Object.hasOwn(paths, name) ? paths[name as keyof typeof paths] : "";
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${name === "more" ? 4 : 1.8}" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
