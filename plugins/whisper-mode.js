// @name Whisper Mode v2 (Hardened E2E Encryption)
// @description AES-256-GCM + 600k PBKDF2-SHA512 + per-message random salt + 128-byte block padding (RAM-only keys).
module.exports = {
  name: 'WhisperMode',
  start() {
    function currentCid() {
      const m = location.pathname.match(/\/channels\/(?:@me|\d+)\/(\d+)/);
      return m ? m[1] : 'global';
    }
    const relockAll = () => {
      for (const el of document.querySelectorAll('[id^="message-content-"]')) {
        if (el.dataset.xelCipher) {
          el.textContent = el.dataset.xelCipher;
          el.style.color = '';
          delete el.dataset.xelDecrypted;
          delete el.dataset.xelCipher;
        }
      }
    };
    const scan = async () => {
      const cid = currentCid();
      if (!window.__xelHasWhisperKey?.(cid) || !window.__xelDecryptWhisper) return;
      for (const el of document.querySelectorAll('[id^="message-content-"]')) {
        if (el.dataset.xelDecrypted) continue;
        const txt = (el.textContent || '').trim();
        if (txt.startsWith('[XELW2:') && txt.endsWith(']')) {
          el.dataset.xelDecrypted = 'pending';
          try {
            const plain = await window.__xelDecryptWhisper(cid, txt);
            el.dataset.xelDecrypted = '1';
            el.dataset.xelCipher = txt;
            el.textContent = plain;
            el.style.color = '#d4c8ff';
            const lock = document.createElement('span');
            lock.className = 'xel-whisper-lock';
            lock.textContent = ' 🔒';
            lock.style.fontSize = '11px';
            el.appendChild(lock);
          } catch {
            delete el.dataset.xelDecrypted;
          }
        }
      }
    };
    window.__xelScanWhisper = scan;
    const origSet = window.__xelSetWhisperKey;
    if (origSet && !origSet.__wrapped) {
      window.__xelSetWhisperKey = async (cid, pass) => {
        await origSet(cid, pass);
        await scan();
      };
      window.__xelSetWhisperKey.__wrapped = true;
    }
    const origClear = window.__xelClearWhisperKey;
    if (origClear && !origClear.__wrapped) {
      window.__xelClearWhisperKey = (cid) => {
        origClear(cid);
        relockAll();
      };
      window.__xelClearWhisperKey.__wrapped = true;
    }
    this._obs = new MutationObserver(() => { scan(); });
    this._obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    this._timer = setInterval(scan, 400);
    scan();
  },
  stop() {
    clearInterval(this._timer);
    this._obs?.disconnect();
  },
};
