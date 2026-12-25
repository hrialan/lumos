export type MobileSystem = "ios" | "android";

/** Null on a computer. */
export function mobileSystem(): MobileSystem | null {
  const { userAgent, maxTouchPoints } = navigator;
  if (/Android/i.test(userAgent)) return "android";
  if (/iPhone|iPad|iPod/.test(userAgent)) return "ios";
  // iPadOS presents itself as a Mac.
  return /Macintosh/.test(userAgent) && maxTouchPoints > 1 ? "ios" : null;
}

/** True when Lumos runs from its home screen icon. */
export function isInstalled(): boolean {
  return (
    matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true)
  );
}

/** What the texts call this device: only an iPhone is named. */
export const deviceName = /iPhone/.test(navigator.userAgent)
  ? "iPhone"
  : "appareil";

export type IntroStep = "concept" | "privacy" | "install" | "welcome";

/** The installed app has its own storage, hence its own short introduction. */
export function introSteps(): [IntroStep, ...IntroStep[]] {
  if (isInstalled()) return ["welcome"];
  return mobileSystem()
    ? ["concept", "privacy", "install"]
    : ["concept", "privacy"];
}
