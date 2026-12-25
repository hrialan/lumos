# Release verification and delivery

Pull requests to main, pushes to main and manual runs run equivalent checks.
The workflow uses the Node version in `.node-version` and npm's lockfile.

| Job | Work |
| --- | --- |
| Verify | Run `npm ci`, formatting, lint, strict type checking and Vitest. |
| Build | After verification, build `dist/` once for the workflow SHA, then record the complete file inventory and SHA-256 digests. |
| Browser | Download that artifact and serve it under `/lumos/` to Chromium, Firefox and WebKit. Verify its digests again before packaging for Pages. Upgrade scenarios may build additional fixtures in temporary directories. |
| Deploy | After successful browser verification on main, verify the Pages archive, compare the run SHA with current main and submit the artifact to Pages. |

Only Deploy has Pages write and OIDC permissions. Promotions share a
concurrency group. The browser job retains traces of failing scenarios for
seven days. The candidate artifact and its separate release evidence are
retained for fourteen days. The site exposes its commit and version in
`release.json`. Settings reads the version from the open application document.

```sh
npm ci
npm run format:check
npm run lint
npm run typecheck
npm run test:unit
npm run build
npm exec -- playwright install --with-deps chromium firefox webkit
npm run test:fixture
npm run test:browser
```

Local tools also need Git, Info-ZIP `unzip` and OpenSSL. Keep the published
baseline commit in Git history for storage and upgrade checks. The production
origin with an active worker is simulated locally in Chromium. The other
analytics tests and ordinary offline-worker scenarios cover all three engines.

GitHub Actions are pinned by commit. Dependabot opens weekly updates for npm
and GitHub Actions. For failed releases, see the [recovery procedure](recovery.md).

## Local release rehearsal

On 2026-12-25, the candidate working tree was copied into a fresh clone
with no installed dependencies. The clone's Git HEAD was
`aceb0dcb516810f5e3da157fb9cf8d8a9642273a`. The candidate changes were
uncommitted and overlaid in the clone. The rehearsal identified the built
files by their complete digests and used release version `1.0.rehearsal`.

Formatting, lint, type checking and all 15 Vitest cases passed. Playwright
passed 33 cases in Chromium, 32 in Firefox and 32 in WebKit. Firefox and
WebKit each skipped the Chromium-only HTTPS worker fixture. All 15 update and recovery cases
passed, including a recovery build and exact comparison of exports after
offline reopening. The pre-test inventory matched every file after the
browser suite. See the [release identity and SHA-256 digests](release-rehearsal.json).

This was a local rehearsal. GitHub Pages was not deployed.
