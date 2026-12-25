import { button, element, escapeHTML } from "./dom.ts";

export const dialog = element<HTMLDialogElement>("dialog");
export let activePhoto: string | null = null;
let dispose: (() => void) | undefined;

export function onDialogClose(disposal: () => void) {
  dispose = disposal;
}

export function close() {
  const disposal = dispose;
  dispose = undefined;
  disposal?.();
  activePhoto = null;
  dialog.close();
  dialog.replaceChildren();
}

export function sheet(
  title: string,
  content: string,
  full = false,
  photoId: string | null = null,
) {
  close();
  element("#toast").hidden = true;
  activePhoto = photoId;
  dialog.className = full ? "zoom" : "";
  dialog.innerHTML = `<div class="row"><h2 id="heading">${escapeHTML(title)}</h2>${button("close", "close", "Fermer")}</div><p id="error" class="danger" role="alert" hidden></p><div id="panel">${content}</div>`;
  element("#close").onclick = close;
  dialog.showModal();
  dialog.scrollTop = 0;
}

export function bindDialog() {
  dialog.oncancel = (event) => {
    event.preventDefault();
    element("#close").click();
  };
  dialog.onclick = (event) => {
    if (
      event.target === dialog &&
      event.clientY < dialog.getBoundingClientRect().top
    )
      close();
  };
}
