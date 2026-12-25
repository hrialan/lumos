export interface Activity {
  hidden: boolean;
  picker: boolean;
  operation: boolean;
  dialog: boolean;
  album: boolean;
  search: boolean;
  notification: boolean;
}

export function createReloadCoordinator(
  readActivity: () => Activity,
  reload: () => void,
) {
  let pending = false;
  let reloading = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let settingsButton: HTMLElement | undefined;

  function schedule() {
    clearTimeout(timer);
    if (!pending || reloading || readActivity().hidden) return;
    timer = setTimeout(() => {
      const { hidden, picker, operation, dialog, album, search, notification } =
        readActivity();
      if (hidden) return;
      if (
        picker ||
        operation ||
        album ||
        search ||
        notification ||
        (dialog && !settingsButton?.isConnected)
      ) {
        schedule();
        return;
      }
      pending = false;
      reloading = true;
      reload();
    }, 2000);
  }

  return {
    schedule,
    request(button?: HTMLElement) {
      pending = true;
      if (button) settingsButton = button;
      schedule();
    },
  };
}
