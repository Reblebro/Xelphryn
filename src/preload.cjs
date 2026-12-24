'use strict';
const { contextBridge, ipcRenderer, webFrame } = require('electron');

const earlyGateScript = `(() => {
  if (window.__xelEarlyGate) return;
  window.__xelEarlyGate = true;
  const SECRET = "6bdf297ce8c2a60405a87918c9d896e787e0cee86743a48da97e34e2f6b6b9ea";
  const DEFAULT_CID = "1585451342858551398";
  const UID = '1581209212799811637';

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
