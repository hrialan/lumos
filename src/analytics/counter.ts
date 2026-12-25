import {
  COUNTER_ENDPOINT,
  COUNTER_INTEGRITY,
  COUNTER_SCRIPT,
  EVENTS,
  PRODUCTION_ORIGIN,
} from "./contract.ts";
import type { EventName } from "./contract.ts";

interface Counter {
  get_data(input?: { path?: string }): {
    p?: string;
    e?: true;
    t?: string;
    b: number;
  };
  count(input: { path?: EventName }): void;
}

const allowedEvents = new Set<string>(EVENTS);
const pending: EventName[] = [];
let initialized = false;
let requested = false;
let loading = false;
let pageCounted = false;
let counter: Counter | undefined;

function onlineAndVisible() {
  return navigator.onLine && !document.hidden;
}

function send(path?: EventName) {
  try {
    counter?.count({ path });
  } catch {
    // Measurement failure must leave the library usable.
  }
}

function flush() {
  if (!counter || !onlineAndVisible()) return;
  if (!pageCounted) {
    pageCounted = true;
    send();
  }
  for (const event of pending.splice(0)) send(event);
}

export function track(event: EventName) {
  if (!allowedEvents.has(event) || !onlineAndVisible()) return;
  if (counter) {
    flush();
    send(event);
  } else if (loading && pending.length < 20) pending.push(event);
}

function connect() {
  if (!onlineAndVisible()) return;
  if (requested) {
    flush();
    return;
  }
  requested = true;
  loading = true;
  const script = document.createElement("script");
  script.onerror = () => {
    loading = false;
    pending.length = 0;
  };
  script.onload = () => {
    loading = false;
    const loaded = (window as Window & { goatcounter?: Counter }).goatcounter;
    if (
      !loaded ||
      typeof loaded.count !== "function" ||
      typeof loaded.get_data !== "function"
    )
      return;
    const bot = loaded.get_data().b;
    loaded.get_data = ({ path } = {}) =>
      path !== undefined && allowedEvents.has(path)
        ? { p: path, e: true, b: bot }
        : { p: "/lumos/", t: "Lumos", b: bot };
    counter = loaded;
    if (!navigator.onLine) pending.length = 0;
    flush();
  };
  script.async = true;
  script.src = COUNTER_SCRIPT;
  script.crossOrigin = "anonymous";
  script.integrity = COUNTER_INTEGRITY;
  script.dataset.goatcounter = COUNTER_ENDPOINT;
  script.dataset.goatcounterSettings = JSON.stringify({
    no_onload: true,
    no_events: true,
  });
  document.head.append(script);
}

export function startAnalytics() {
  if (
    initialized ||
    location.origin !== PRODUCTION_ORIGIN ||
    window.top !== window
  )
    return;
  initialized = true;
  document.addEventListener("visibilitychange", connect);
  window.addEventListener("online", connect);
  window.addEventListener("offline", () => {
    pending.length = 0;
  });
  connect();
}
