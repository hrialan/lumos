import { mount } from "svelte";
import "./app.css";
import App from "./App.svelte";

mount(App, { target: document.getElementById("app")! });

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  // Without it Lumos still works online, so a failure is not reported.
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
