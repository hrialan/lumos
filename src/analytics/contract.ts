export const PRODUCTION_ORIGIN = "https://hrialan.github.io";
export const COUNTER_SCRIPT = "https://gc.zgo.at/count.v5.js";
export const COUNTER_ENDPOINT = "https://hrialan-lumos.goatcounter.com/count";
export const COUNTER_INTEGRITY =
  "sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ";

export const EVENTS = [
  "camera_open",
  "photo_saved",
  "photo_import",
  "album_created",
  "photo_deleted",
  "photo_export",
  "search",
  "retention_changed",
  "install_guide",
  "help_open",
] as const;

export type EventName = (typeof EVENTS)[number];
