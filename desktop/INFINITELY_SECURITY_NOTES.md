# Infinitely Studio: License and Electron Security Notes

Everything we did, from the first question to the working result.

---

## 1. The two questions

1. **"Is the license secure now?"**
2. **"How do we stop users from reaching `window.electron` from iframe scripts or custom windows?"**

---

## 2. What was wrong at the start

### License

| # | Problem | Effect |
|---|---------|--------|
| 1 | The preload exposed `license.load/activate/validate/deactivate` but **not** `license.save`. `license.api.js` called `window.electron.license.save`, got `undefined`, and silently fell back to `localStorage`. | The encrypted `license.enc` was **never written**. The license key sat in **plaintext in `localStorage`**. |
| 2 | The preload exposed `license:activate/validate/deactivate`, but the main process only handled `license:save/load`. | Those three calls would fail with "No handler registered". |
| 3 | Any script in a same-origin iframe could read `parent.localStorage`. | The license key could be stolen. |
| 4 | The web build had no desktop check. | Paid plans could be activated on the web, which contradicts "web is Free only". |

What was already correct: the plan is only granted **after Lemon Squeezy validates it** (`verifiedPlan`). Editing `localStorage` alone never upgraded anyone, and offline means Free.

### Electron hardening

| # | Problem |
|---|---------|
| 1 | `installSecurityHandlers()` in `security.cjs` was **never called**. It was dead code. |
| 2 | The navigation check used `url.startsWith(origin)`. `https://infinitely.pages.dev.evil.com` passes that check. |
| 3 | The `window.open` handler passed **any** URL to `shell.openExternal` (including `file:`). |
| 4 | The updater and GPU IPC channels (`update:*`, `gpu:*`) used raw `ipcMain.handle` with **no sender check**. |
| 5 | The preload had `window.parent = 'Infinitely-Studio'`. It only touches the preload's isolated world, so it did nothing. |

### Why the iframe guards never worked

The old guards were `implementInMainWindow` in the preload and `isTrustedMainFrame` in the main process. Neither could work:

- `contextBridge` functions **run inside the main frame**. When an iframe calls `parent.electron.something()`, the check runs in the main frame's context and sees "main frame", so it passes.
- The main process then receives an IPC message from the main frame and cannot tell it came from an iframe.
- The real cause is that the canvas and preview iframes are **same-origin** (`about:srcdoc`, and your runtime scripts use `window.parent.*`). Same-origin script can reach `parent.electron`, `parent.localStorage` and IndexedDB, and can even inject code into the parent.

No preload trick can fix that. The only complete fixes are making the user-script iframes **cross-origin** (e.g. `sandbox="allow-scripts"` without `allow-same-origin`), or making sure nothing valuable is reachable.

---

## 3. Decisions

- **No `sandbox` on iframes.** Your decision. The preview needs `window.parent` access, and the GrapesJS canvas must stay same-origin anyway.
- **Claim-once capability** for `window.electron` instead (section 5).
- Web build = **Free only**.

---

## 4. License architecture (final)

```
Renderer (web app)                    Electron main process
------------------                    ---------------------
ActivateLicenseDialog
        |
license.api.js  ------ IPC ------>   license.cjs
  - maps variantId -> plan             - holds the license key + instance id
  - holds verifiedPlan                 - calls Lemon Squeezy (activate/validate/deactivate)
  - web build = Free                   - stores the record with safeStorage (license.enc)
  - never sees the key                 - returns only a sanitized summary
```

### Why `license.api.js` still exists when `license.cjs` exists

They do different jobs.

**`license.cjs` (main process)** is the secure part:
- It holds the license key and instance id, which never leave this process.
- It calls Lemon Squeezy.
- It stores the record encrypted with `safeStorage`.
- It returns only a sanitized summary: last 4 characters of the key, `variantId`, status, expiry, product and variant name, email.

**`license.api.js` (renderer)** is the app-side glue that must stay in the renderer:
- **Maps `variantId` to a plan** using `plans.js`, which lives in the web app.
- **Holds `verifiedPlan`** and provides `getCurrentPlan()`, which `projectPlanLimit.js` and the rest of the UI use for limits.
- **Keeps the same exports** that `ActivateLicenseDialog` and others already import: `initLicenseState`, `activateLicense`, `getLicense`, `getCurrentPlan`, `validateLicense`, `deactivateLicense`, `clearLocalLicense`.
- **Runs `initLicenseState()` at startup**: reads status, validates with the server, applies the plan.
- **Enforces Free-only on the web**: no bridge means nothing can be activated.
- **Cleans IPC error messages** and **removes the old plaintext `localStorage` license** (also frees its seat on Lemon Squeezy).

In short: `license.cjs` guards the secret and talks to the server. `license.api.js` turns the result into "which plan is this user on" for the UI. Removing it would break the dialog, the plan limits and the startup check.

### IPC channels

| Channel | Does |
|---------|------|
| `license:status` | Returns the sanitized stored license (no network) |
| `license:activate` | Activates a key, stores it encrypted |
| `license:validate` | Re-validates with Lemon Squeezy |
| `license:deactivate` | Deactivates on the server and clears local storage |

### Device label

When a license is activated, `license.cjs` sends Lemon Squeezy an activation name like:

```
Infinitely Studio - YOUSEF-PC (Windows) #a1b2c3d4
```

- It is built from the computer name, OS, and a short hash of computer name + OS user + platform + architecture, so it stays the same after a reinstall.
- It is **only a label** so you can recognise devices in the Lemon Squeezy dashboard. Nothing is enforced with it: `validate` uses the stored instance id, and the real limit is the **activation limit** you set on the product or variant.
- Changing or deleting local files cannot free a seat. The old activation stays registered at Lemon Squeezy until it is deactivated.
- The computer name is sent to Lemon Squeezy, so mention it in your privacy policy. To send less, change `getDeviceLabel()` in `license.cjs`.
- Activations made before this change keep their old random-ID names.

`license:save` and `license:load` were **removed**. The renderer can no longer read or write raw license data.

Network failure behaviour is unchanged: `validate` throws, the renderer treats the license as unverified, and the user is on Free until validation succeeds.

---

## 5. The `window.electron` solution: claim-once

### What we learned

`contextBridge.exposeInMainWorld("electron", ...)` defines `window.electron` as **read-only and non-configurable**. You cannot delete it or set it to `null`. Doing `window.electron = null` in an ES module throws:

```
Uncaught TypeError: Cannot assign to read only property 'electron' of object '#<Window>'
```

### How it works

- `window.electron` is a **harmless stub**: `{ isDesktop, version, reloadApp, claim }`.
- `claim()` returns the **full privileged API exactly once** per page load. After that it returns `null`.
- `src/utils/electronApi.js` calls `claim()` when the app loads and exports the result as `electronApi`. It lives in module scope, where iframe scripts cannot reach it.
- Everything privileged (window controls, updater, Dropbox, license, GPU, `openExternal`) is used through `electronApi`, never through `window.electron`.

### Verified in a real Electron (v45) test

- The window got the full API through `electronApi`.
- An iframe script calling `parent.electron.claim()` got `null`.
- `parent.electron.license`, `.dropbox` and `.minimize` were `undefined` for the iframe.
- Reading `parent.localStorage` for the license key gave `null`.

### Rules for the code base

1. **Only `src/utils/electronApi.js` may call `window.electron.claim()`.** A second caller gets `null`. This was the cause of the "can't access any API" bug (two files claiming).
2. Import with `import { electronApi } from "@/utils/electronApi"`.
3. `window.electron?.isDesktop`, `window.electron.version()` and `window.electron.reloadApp()` still work. They are public and harmless.

### Console diagnostics in `electronApi.js`

| Message | Meaning |
|---------|---------|
| `window.electron is missing` | The origin isn't trusted, or the app wasn't restarted after updating `preload.cjs` |
| `Outdated preload: ...claim is missing` | Old preload still running |
| `claim() returned null: already claimed` | Another file claimed it |

---

## 6. Electron hardening (what each file does)

### `desktop/utils/ipc-security.cjs`
- `isTrustedSender` accepts IPC only from the **top frame** of a real window whose **exact origin** is trusted. Never `startsWith`.
- `secureOn` and `secureHandle` wrap `ipcMain.on` and `ipcMain.handle`.
- Trusted origins: `https://infinitely.pages.dev`, plus `https://localhost:5173` and `http://localhost:5173` when not packaged.

### `desktop/preload.cjs`
- Exposes `window.electron` **only** on the top frame of a trusted origin.
- Exposes the stub plus `claim()`. The full API is returned by `claim()` once.
- Logs a warning if the origin is untrusted and nothing is exposed.
- Removed `window.parent = ...` and the ineffective frame guard.

### `desktop/security.cjs` (now actually used)
- Denies all permissions except `clipboard-sanitized-write` and `fullscreen`.
- Denies `window.open` (external links open in the browser **only for https**).
- Blocks `<webview>`.
- Locks main-window navigation and redirects to trusted origins.
- Adds `nosniff` and `no-referrer` headers.
- **CSP is OFF by default.** Enable it for testing with `INFINITELY_ENABLE_CSP=1`. It has never run before and may break previews.
- Only applies to the `persist:infinitely` session, so the Dropbox popup and the splash window keep their previous behaviour.

### `desktop/main-process.cjs`
- Uses `secureOn` and `secureHandle` for window controls, `app:version`, `dropbox:open-auth` and `open-external`.
- Validates the Dropbox URL (https, dropbox.com only) and the external URL.
- **Calls `registerLicenseIpc()`**.

### `desktop/utils/gpu.cjs`
- `gpu:*` handlers now use `secureHandle`.

### `electron-main.cjs`
- Calls `installSecurityHandlers()` before creating windows.
- `update:*` handlers use `secureHandle`.
- Removed its own weak navigation and `window.open` handlers.
- Explicit `webviewTag: false` and `nodeIntegrationInSubFrames: false`.

---

## 7. File map

| File | Path in project | Status |
|------|-----------------|--------|
| `preload.cjs` | `desktop/preload.cjs` | replaced |
| `main-process.cjs` | `desktop/main-process.cjs` | replaced |
| `security.cjs` | `desktop/security.cjs` | replaced |
| `gpu.cjs` | `desktop/utils/gpu.cjs` | replaced |
| `ipc-security.cjs` | `desktop/utils/ipc-security.cjs` | **new** |
| `license.cjs` | `desktop/utils/license.cjs` | **new** |
| `electron-main.cjs` | project root | replaced |
| `electronApi.js` | `src/utils/electronApi.js` | **new** (replaces your old file that set `window.electron = null`) |
| `license.api.js` | `src/api/license.api.js` | replaced |
| `useAppUpdate.js` | `src/hooks/useAppUpdate.js` | replaced |
| `ElectronTitleBar.jsx` | `src/components/desktop/ElectronTitleBar.jsx` | replaced |
| `electron.d.ts` | `src/electron.d.ts` | replaced |
| `dropboxHandlers.jsx` | `src/helpers/dropboxHandlers.jsx` | **manual edit** (below) |

### Dropbox: manual edit

The copy of `dropboxHandlers.jsx` in the first upload had a damaged line (`fetch("https:` with the rest of the URL cut off), so no full file was shipped. The change:

1. Add at the top: `import { electronApi } from "@/utils/electronApi";`
2. In the `window.electron?.isDesktop` block, use `const dropbox = electronApi?.dropbox;`. If `dropbox` is missing, show a toast and `return`. Then call `dropbox.openAuth(authUrl)` and `dropbox.onOAuthCallback(...)` instead of `window.electron.dropbox...`.

---

## 8. Problems we hit and how they were fixed

| Problem | Cause | Fix |
|---------|-------|-----|
| `Cannot assign to read only property 'electron'` | Tried `window.electron = null`; `contextBridge` properties are read-only | Claim-once stub (section 5) |
| "Can't access any API" after claim | `claim()` is single-use and was called from two files | One file, `electronApi.js`, owns the claim |
| `No handler registered for 'license:activate'` | Old hybrid `main-process.cjs` only `require`d `license.cjs`, which only **exports** `registerLicenseIpc` and never ran it | New `main-process.cjs` calls `registerLicenseIpc()` |
| Wrong import in `license.cjs` | `require("../../files (1)/ipc-security.cjs")`, a leftover from the download folder | Changed to `require("./ipc-security.cjs")` |

---

## 9. Honest limits (what this does NOT do)

- A same-origin iframe can still read `parent.localStorage` and IndexedDB, and a determined script can tamper with the page (for example by patching built-in prototypes). Claim-once blocks the simple `parent.electron.x()` calls. It is not a security boundary against same-origin code.
- The license **key** is safe because it never reaches the renderer.
- Plan limits are enforced in renderer JavaScript against IndexedDB. A determined user can bypass them. Real enforcement means gating expensive features in the main process or on a server.
- The Lemon Squeezy network calls were not exercised in the test environment (no internet). Test with a real test-mode key.
- Files derived from the upload had comments stripped. Diff against your originals if you want to keep old comments.

### Possible future work
- Make the **preview** iframe an opaque origin: `sandbox="allow-scripts"` without `allow-same-origin`, and switch `window.parent.*` calls to `postMessage`. (Not done, by decision.)
- Server-side or main-process enforcement for paid features.
- An offline grace period using a signed cached validation.
- Turn on the CSP after testing it in dev.

---

## 10. Test checklist

- [ ] App starts with no errors in the terminal or the DevTools console.
- [ ] Title bar buttons work (reload, minimize, maximize, close).
- [ ] Activate a test-mode license key. The plan changes.
- [ ] Restart the app. The license persists (`license.enc` in the app's userData folder).
- [ ] Deactivate. The plan returns to Free and the seat is freed on Lemon Squeezy.
- [ ] Offline start. The plan is Free until validation succeeds.
- [ ] Update check and download work.
- [ ] Dropbox login works.
- [ ] Preview fullscreen and clipboard paste still work.
- [ ] In the DevTools console, `window.electron.claim()` returns `null`, and `window.electron.license` is `undefined`.
- [ ] Optional: run once with `INFINITELY_ENABLE_CSP=1` and fix anything it blocks.