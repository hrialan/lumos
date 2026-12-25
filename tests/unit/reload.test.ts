import { afterEach, expect, it, vi } from "vitest";
import { createReloadCoordinator } from "../../src/pwa/reload";
import type { Activity } from "../../src/pwa/reload";

const idle: Activity = {
  hidden: false,
  picker: false,
  operation: false,
  dialog: false,
  album: false,
  search: false,
  notification: false,
};

afterEach(() => vi.useRealTimers());

it.each(Object.keys(idle) as (keyof Activity)[])(
  "waits for the %s state to clear and reloads only once",
  (state) => {
    vi.useFakeTimers();
    const activity = { ...idle, [state]: true };
    const reload = vi.fn();
    const updates = createReloadCoordinator(() => activity, reload);
    updates.request();
    vi.advanceTimersByTime(6000);
    expect(reload).not.toHaveBeenCalled();
    activity[state] = false;
    updates.schedule();
    vi.advanceTimersByTime(1999);
    expect(reload).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(reload).toHaveBeenCalledTimes(1);
    updates.request();
    vi.advanceTimersByTime(6000);
    expect(reload).toHaveBeenCalledTimes(1);
  },
);
