import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app")! });

// iOS shows the pressed state of a control only on a page that listens to touches.
document.addEventListener("touchstart", () => {}, { passive: true });

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // Without it Lumos still works online, so a failure is not reported.
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
