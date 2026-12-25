# Release baseline

Reference revision `aceb0dcb516810f5e3da157fb9cf8d8a9642273a`. Line numbers refer
to that revision. Tick each case only when its replacement passes on both
engines. Screenshots are diagnostic output, not pixel assertions.

## Migration checklist

### tests/smoke.py

- [x] S01 Series (29–64). Decode empty-album.svg, create an album, enable shutter, save three shots on one stream. Inject quota failure before shot two, show both errors, retry, clear the error and check each count.
- [x] S02 Preview and cleanup (65–95). Decode latest preview, fit the full shutter at 667×320, finish at 390×844, verify three bright thumbnails and ended tracks. Reload into empty quick photos, reopen three members, deny camera and add a fourth via picker.
- [x] S03 Responsive shell (97–124). Check empty.svg, visible hint and actionable capture at 320×568, 375×667 and 390×740. No overflow at widths 1280, 768, 320 and 390 with height 844. Check capture and install visibility.
- [x] S04 Offline guide (124–145). Show Safari steps, dismiss, wait for worker control and reload offline. Hint stays hidden. Check French heading, Photos tab, logo, help title, local-only copy and image decoding.
- [x] S05 Quick capture (146–163). Change three days to three hours. Require one rear-facing picker input without video. Save icon, reopen help and check rental example and illustration.
- [x] S06 Edit and search (164–186). Decode nonzero preview, keep title through zoom, create 30-day album, hide individual duration, save and close. Quick grid clears, “cles bureau” finds Test and “perdu” finds nothing.
- [x] S07 Retention (187–203). Import two copies for three members. Check 30-day album and capped deadlines, then seven days from album creation for all members.
- [x] S08 Downloads (204–213). Check three ZIP entries, CRC, two exact imported copies and exact single download. Confirm deletion leaves two.
- [x] S09 Expiry (214–245). Quick import uses three hours. Expire album on visibility change, lose both originals and group, retain one quick photo across reload. Expire that photo, reload empty with no groups and retained default.
- [x] S10 Settings (246–259). Check GoatCounter notice, 0.125 default, visible refresh, storage heading and focus restoration. No external HTTP requests or page errors in the quick-photo context.
- [x] S11 Platform paths (260–294). Suppress standalone iPhone hint, show Android Chrome guide once across reload, save via rear picker and via desktop shutter.

### tests/updates.py

- [x] U01 Picker (43–61). Wait for worker control. Activate v2 while picker is open, keep initial title beyond idle delay, save and observe v2.
- [x] U02 Draft (62–69). Activate v3 during edit, retain v2 title and unsaved field, then save and see edited card on v3.
- [x] U03 Forced refresh (70–82). With unchanged worker, navigate from dev to 1.0.40, preserve card and leave one cache with version3 suffix prefix.
- [x] U04 Failure (83–97). Remove keys.svg, check failure message, reload offline with saved card and 1.0.40, check connectivity message and previous cache.

### tests/analytics.py

- [x] A01 Visit (1–38, 77–92). Intercept production URL with synthetic query and referrer, block workers. Expect 12 requests including script, fixed /lumos/ visit with Lumos title and ten events. No referrer, POST body or count fields outside p, e, t, rnd, b.
- [x] A02 Actions (39–92). Require e=true without title and exactly one each of help_open, install_guide, retention_changed, album_created, search, camera_open, photo_saved, photo_export, photo_deleted and photo_import. Include continued typing, note edit, download, cancelled then confirmed deletion and two-file import.

## Reference run

On 2026-12-24, macOS arm64, uv 0.14.0 and Playwright 1.65.3, both Chromium
1255 and WebKit 2388 passed S01–S11, U01–U04 and A01–A02. Inputs were
canvas video, Chromium fake media and repository icons. The counter script
matched the app's SHA-384 pin and all measurement requests were fulfilled
locally. These simulations do not establish native device behavior.

## Replacement coverage

The replacement suites passed on Chromium, Firefox and WebKit before the
Python tests were retired. The baseline remains available in Git history.

| Baseline cases | Playwright replacement |
| --- | --- |
| S01–S02 | `capture.spec.ts`: series, failure and retry, preview, landscape, fallback and track cleanup |
| S03–S04 | `navigation.spec.ts` and `worker.spec.ts`: phone layout, Safari guide, offline shell and help assets |
| S05–S06 | `capture.spec.ts`, `navigation.spec.ts` and `worker.spec.ts`: rear picker, retention default, draft and search, French help |
| S07–S09 | `storage-atomicity.spec.ts`, `storage.spec.ts`, `export.spec.ts` and domain tests: retention, atomic writes, CRC and original bytes, cleanup |
| S10–S11 | `shell.spec.ts`, `storage.spec.ts`, `navigation.spec.ts` and `capture.spec.ts`: metadata and settings, keyboard focus, installed iPhone, Android and desktop capture |
| U01–U04 | `updates.spec.ts`: blocked reloads, visible idle, same-version refresh, failed and successful retries, offline reopening |
| A01–A02 | `analytics.spec.ts`: the fixed visit, ten events, intercepted traffic and absence of user data |

U03 inspected a single legacy cache after refresh. The replacement verifies
a new cache and the same displayed version. The current worker retains a
previous cache while its resources may still be needed by another tab.
