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
