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
