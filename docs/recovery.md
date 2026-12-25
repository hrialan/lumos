# Update and recovery

Lumos checks for updates on startup, return to visibility, reconnect and
every 15 minutes while visible. Automatic reload waits for an idle page.
Settings displays the version of the open document. **Forcer la mise à
jour** requests new static files even at the current version.

If a download fails, reconnect and retry from Settings. The installed
release can reopen offline with its library. Keep site data to preserve
the IndexedDB library.

## Recover a published release

1. Stop promotion and identify the last working source revision and release
   record.
2. Restore the working source on main through normal review. Keep the
   production origin, project path, scope and IndexedDB version. Build a
   fresh release identity from that revision.
3. Run the normal checks and promote the static artifact that passed them.
4. Open an affected profile online, confirm the recovery version, then close
   and reopen offline. Compare an export created before the upgrade and an
   export created on the upgraded version. An offline device receives the
   recovery after reconnecting.

The local rehearsal uses independently built releases on the same origin
and compares exact original bytes across an offline restart.

```sh
npm run build
npm run test:browser -- updates.spec.ts
```

## Real-device checklist

Use a disposable library on each device. Record the OS, browser and browser
version, installation mode and permission state with each result.

- Install from Safari on iPhone and Chrome on Android. Open from the home
  screen and confirm Settings shows the expected version.
- Deny the camera, verify the picker fallback, then grant camera access.
  Capture one quick photo and a series in an album. Rotate mid-series.
- Lock the device during capture, unlock and confirm the camera indicator
  clears. Add a photo with a short deadline and check cleanup after resuming.
- Close the app, turn on airplane mode and reopen from its icon. Import a
  disposable image, find it and download its original.
- Export an album ZIP and open it in the device file manager. Record whether
  all expected files open.
- Reconnect, request an update, confirm the version and repeat the offline
  reopening check.

Record device observations separately from browser simulations.

### Device results

The maintainer confirmed completion of the physical iPhone and Android
checklist. Device models, OS and browser versions, and individual
observations were not supplied. Browser simulations are recorded separately
in the [release rehearsal](delivery.md#local-release-rehearsal).
