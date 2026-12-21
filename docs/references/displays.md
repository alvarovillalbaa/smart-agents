# Windows and LG webOS displays

The display API is optional. It returns counts across all stored runs, including
failures and cancellations. Both clients take an initial baseline and alert on
a net increase in terminal runs during subsequent 30-second checks. Multiple
finishes can produce one alert. A simultaneous restart or deletion can conceal
a finish. For a fixed group of runs use the [Chrome tab](chrome-setup.md).

## Enable or revoke access

Use the [hub setup](../INSTALL.md) and a trusted HTTPS origin. Set
`HUB_DISPLAY_TOKEN` to a separate random secret of 32–128 URL-safe characters
(letters, digits, hyphens or underscores) and restart the API. Keep other
hub credentials off these machines. Disable with an empty value or rotate
and restart to revoke all displays together. There is no per-display pairing
or revocation yet. Anyone with this shared token can see activity counts.

The hosted page at `/display/` contains no account data. Its only data request
is `GET /v1/display/counts` with a bearer header. It never requests run titles,
instructions or actions. Keep the token out of URLs, packages, repository files
and logs. A 401 or 404 ends the session. A transient failure flags stale data.

## Windows

From the repository root with Node 24, run `node apps/windows/watch.mjs --sample`
for a local, two-snapshot demonstration. It makes no requests or OS alerts.
For live use supply `HUB_PUBLIC_URL` and `HUB_DISPLAY_TOKEN` through the process
environment and run `node apps/windows/watch.mjs` in the interactive desktop
session. The watcher prints counts and requests a generic notification-area
balloon via Windows PowerShell and Windows Forms. Press Ctrl+C to exit.
Muted notifications or system policy can suppress alerts. There is no
installed service or automatic startup.

## LG webOS

Open the hub's HTTPS `/display/` page on the TV. Select **Try sample** for
synthetic activity without a data call. Use arrow keys and OK to select
controls. Enter only the display token for live counts. **Disconnect** clears
the in-memory reader. The alert appears on the open board, without overlays
on other apps.

For a hosted LG launcher, set only the public HTTPS origin in `HUB_PUBLIC_URL`.
Use Node 24 and Python 3 on the build machine. The staging command requires a
fresh output directory, includes the hub origin and excludes credentials.

```sh
node apps/webos/prepare.mjs
ares-package dist/smart-agents-webos
```

See LG's [hosted template](https://webostv.developer.lge.com/develop/getting-started/app-template)
and [app metadata](https://webostv.developer.lge.com/develop/references/appinfo-json).
The launcher loads the same HTTPS page as the browser.

## Qualification

Run `npm test` with the authored fixtures. For device acceptance, check a
first sample without historical alerts, simultaneous completions, a dropped
network, recovery and revocation. Verify TV arrow navigation, password entry,
disconnect during a pending request and actual Windows balloon visibility.
Fixture success alone cannot establish those outcomes.
