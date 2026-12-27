// One short message at a time, shown by App.svelte.

let message = $state("");
let timer: ReturnType<typeof setTimeout> | undefined;

export const toast = {
  get message() {
    return message;
  },
  show(text: string) {
    message = text;
    clearTimeout(timer);
    timer = setTimeout(() => (message = ""), 6000);
  },
  clear() {
    clearTimeout(timer);
    message = "";
  },
};
