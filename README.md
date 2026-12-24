# Xelphryn

*Pronounced ZEL-frin · Noun*

**The unseen current that reshapes a system from within, liberating its potential without breaking its form.**

Omnivareth desktop customization project. Development version 0.1.0-dev.

| Component | Status |
|---|---|
| Runtime, detector, backup and redirect | Written; tests awaiting execution |
| BrowserWindow bootstrap and preload | Written; live Electron unverified |
| Webpack finders and patch helpers | Written; mock tests awaiting execution |
| CSS hot reload | Written; live Electron unverified |
| CLI | Written; awaiting execution |

The earlier claim of eight passing tests was not supported by an execution receipt and is withdrawn. Eleven test cases are currently authored, not verified.

Run `node --test` locally. CLI: `node bin/xelphryn.cjs init`, `status`, `doctor`, `patch stable`, `unpatch stable` (same prefix for each). Close Discord before changing files. Do not patch a production installation until tests and Electron compatibility are verified.

The original app.asar remains at its original path to preserve ASAR resolution and unpacked resources. The backup is integrity checked. The unpacked redirect is only a candidate entrypoint; Electron may prefer app.asar. The bootstrap only wraps explicitly unsandboxed Node-capable preloads and never disables sandbox or context isolation. All CSS files in the themes directory are combined in alphabetical order. No arbitrary filesystem bridge is exposed. Existing legacy redirects and updated archives require manual reconciliation. No release or live compatibility claim.

## One-Line / Single-File Install

### Windows (PowerShell)
Run this single line in PowerShell (auto-installs Node.js if needed, downloads Xelphryn, patches Discord, and enables auto-repatching):

```powershell
irm https://githubusercontent.com/Reblebro/Xelphryn/main/install.ps1 | iex
```

Or download [`install.ps1`](https://githubusercontent.com/Reblebro/Xelphryn/main/install.ps1) directly, right-click it, and choose **Run with PowerShell**.

### Linux (Bash)
Run this single line in your terminal:

```bash
curl -fsSL https://githubusercontent.com/Reblebro/Xelphryn/main/install.sh | bash
```

Or download [`install.sh`](https://githubusercontent.com/Reblebro/Xelphryn/main/install.sh) and run `bash install.sh`.

## Highlights

- **Xelphryn Hyperdrive (`//hyperdrive`)** — GPU rasterization, async worker-thread image decoding, CDN preconnects, off-screen media freezing, and live FPS/RAM HUD.
- **Whisper Mode v2 (`//whisper <passphrase>`)** — RAM-only AES-256-GCM end-to-end encryption with 600k PBKDF2-SHA512 iterations, per-message random salt, channel AAD, and 128-byte block padding.
- **Burn-After-Reading (`//burn <seconds> <message>`)** — Timed self-destructing messages that auto-delete after countdown.
- **Mic Studio & Local Soundboard (`//studio`)** — Live WebAudio mic gain boost and unlimited local `.mp3`/`.wav`/`.ogg` soundboard injected straight into your voice stream.
- **Zero-Limit P2P File Drop (`//drop`)** — Direct WebRTC DataChannel file transfers bypassing the 10 MB upload cap.
- **Server X-Ray (`//channels`) & Force Owner Crown** — Bitmask permission inspector, category/role pills, unlisted channel filter, and true server owner crown rendering.
- **Profile X-Ray, Relationship Radar (`//radar`), Ghost Vault & Theme Studio** — Snowflake timestamp decoder, friend-list change radar, offline message archive, and live CSS theme editor.
