'use strict';
const { contextBridge, ipcRenderer, webFrame } = require('electron');

const earlyGateScript = `(() => {
  if (window.__xelEarlyGate) return;
  window.__xelEarlyGate = true;
  const SECRET = "6bdf297ce8c2a60405a87918c9d896e787e0cee86743a48da97e34e2f6b6b9ea";
  const DEFAULT_CID = "1585451342858551398";
  const UID = '1581209212799811637';

  const whisperKeys = new Map();
  async function deriveWhisperKey(pass) {
    const enc = new TextEncoder();
    const mat = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: enc.encode('xelphryn-whisper-v1'), iterations: 100000, hash: 'SHA-256' },
      mat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }
  async function encryptWhisper(key, plain) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain));
    const out = new Uint8Array(iv.length + ct.byteLength);
    out.set(iv, 0);
    out.set(new Uint8Array(ct), iv.length);
    return '[XELW:' + btoa(String.fromCharCode(...out)) + ']';
  }
  async function decryptWhisper(key, token) {
    const raw = Uint8Array.from(atob(token.slice(6, -1)), c => c.charCodeAt(0));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
    return new TextDecoder().decode(pt);
  }
  window.__xelSetWhisperKey = async (cid, pass) => { whisperKeys.set(String(cid), await deriveWhisperKey(pass)); };
  window.__xelClearWhisperKey = (cid) => { whisperKeys.delete(String(cid)); };
  window.__xelGetWhisperKey = (cid) => whisperKeys.get(String(cid)) || null;
  window.__xelDecryptWhisper = decryptWhisper;


  async function sign(cid, ts, text) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(UID + ':' + cid + ':' + ts + ':' + text));
    const hex = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    return '[XEL:' + ts + ':' + hex + ']';
  }

  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(method, url, ...rest) {
    this.__xelM = String(method || '').toUpperCase();
    this.__xelU = String(url || '');
    return origOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function(body) {
    const match = this.__xelU?.match(/\\/api\\/v\\d+\\/channels\\/(\\d+)\\/messages$/);
    const gated = window.__xelGatedChannel || DEFAULT_CID;
    if (this.__xelM === 'POST' && match && typeof body === 'string') {
      try {
        const parsed = JSON.parse(body);
        const text = parsed?.content || '';
        if (text.startsWith('//')) {
          window.__xelRunSlash?.(match[1], text);
          setTimeout(() => {
            Object.defineProperty(this, 'readyState', { value: 4, configurable: true });
            Object.defineProperty(this, 'status', { value: 400, configurable: true });
            Object.defineProperty(this, 'statusText', { value: 'Bad Request', configurable: true });
            Object.defineProperty(this, 'responseText', { value: '{"message":"Xelphryn local command"}', configurable: true });
            this.dispatchEvent(new Event('readystatechange'));
            this.dispatchEvent(new Event('load'));
            this.dispatchEvent(new Event('loadend'));
            setTimeout(() => {
              for (const li of document.querySelectorAll('li[id^="chat-messages-"]')) {
                if ((li.textContent || '').includes(text)) li.remove();
              }
            }, 60);
          }, 15);
          return;
        }
        const wKey = whisperKeys.get(match[1]);
        if (wKey && text && !text.startsWith('//') && !text.startsWith('[XELW:')) {
          encryptWhisper(wKey, text).then((cipher) => {
            parsed.content = cipher;
            origSend.call(this, JSON.stringify(parsed));
          });
          return;
        }
      } catch {}
    }
    if (this.__xelM === 'POST' && match && gated && match[1] === gated && typeof body === 'string') {
      try {
        const parsed = JSON.parse(body);
        const text = parsed?.content || '';
        if (text && !text.startsWith('//') && !text.includes('[XEL:')) {
          const ts = Math.floor(Date.now() / 1000);
          sign(match[1], ts, text).then((proof) => {
            parsed.content = text + ' ' + proof;
            origSend.call(this, JSON.stringify(parsed));
          });
          return;
        }
      } catch {}
    }
    return origSend.call(this, body);
  };
})();`;
webFrame.executeJavaScript(earlyGateScript).catch(() => {});


let initialCss = '';
try {
  const payload = ipcRenderer.sendSync('xelphryn:sync-bootstrap');
  if (payload && typeof payload.bundle === 'string') {
    initialCss = typeof payload.css === 'string' ? payload.css : '';
    webFrame.executeJavaScript(payload.bundle).catch((err) => {
      console.error('[Xelphryn] Renderer injection failed', err);
    });
  }
} catch (err) {
  console.error('[Xelphryn] Bootstrap IPC failed', err);
}

try {
  contextBridge.exposeInMainWorld(
    'XelphrynNative',
    Object.freeze({
      getState: () => ipcRenderer.invoke('xelphryn:get-state'),
      saveSettings: (next) => ipcRenderer.invoke('xelphryn:save-settings', next),
      readTheme: (name) => ipcRenderer.invoke('xelphryn:read-theme', name),
      saveTheme: (name, css) => ipcRenderer.invoke('xelphryn:save-theme', name, css),
      saveAsset: (name, url) => ipcRenderer.invoke('xelphryn:save-asset', name, url),
    })
  );
} catch {}

function applyCss(css) {
  if (typeof css !== 'string') return;
  webFrame
    .executeJavaScript('window.Xelphryn?.updateTheme(' + JSON.stringify(css) + ')')
    .catch((err) => {
      console.error('[Xelphryn] Theme update failed', err);
    });
}

ipcRenderer.on('xelphryn:theme-css', (_event, css) => {
  applyCss(css);
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => applyCss(initialCss), { once: true });
} else {
  applyCss(initialCss);
}
