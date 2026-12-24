# Xelphryn

**Unseen. Unbound. Transformative.** — A zero-dependency, security-hardened Discord desktop client mod for Linux & Windows.

## Quick Install (Linux)

```bash
git clone https://github.com
cd Xelphryn
./install.sh
```

Restart Discord and open **User Settings → Xelphryn** to customize your layout, spacing, themes, and plugins.

## Highlights

- **Xelphryn Hyperdrive (`//hyperdrive`)** — GPU rasterization, async worker-thread image decoding, CDN preconnects, off-screen media freezing, and live FPS/RAM HUD.
- **Whisper Mode v2 (`//whisper <passphrase>`)** — RAM-only AES-256-GCM end-to-end encryption with 600k PBKDF2-SHA512 iterations, per-message random salt, channel AAD, and 128-byte block padding.
- **Burn-After-Reading (`//burn <seconds> <message>`)** — Timed self-destructing messages that auto-delete after countdown.
- **Mic Studio & Local Soundboard (`//studio`)** — Live WebAudio mic gain boost and unlimited local `.mp3`/`.wav`/`.ogg` soundboard injected straight into your voice stream.
- **Zero-Limit P2P File Drop (`//drop`)** — Direct WebRTC DataChannel file transfers bypassing the 10 MB upload cap.
- **Server X-Ray (`//channels`) & Force Owner Crown** — Bitmask permission inspector, category/role pills, unlisted channel filter, and true server owner crown rendering.
- **Profile X-Ray, Relationship Radar (`//radar`), Ghost Vault & Theme Studio** — Snowflake timestamp decoder, friend-list change radar, offline message archive, and live CSS theme editor.
