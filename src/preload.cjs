'use strict';
const { contextBridge, ipcRenderer, webFrame } = require('electron');

const earlyGateScript = `(() => {
  if (window.__xelEarlyGate) return;
  window.__xelEarlyGate = true;
  const SECRET = "6bdf297ce8c2a60405a87918c9d896e787e0cee86743a48da97e34e2f6b6b9ea";
  const DEFAULT_CID = "1585451342858551398";
  let UID = '1581209212799811637';
  window.__xelSetUid = (id) => { if (/^\d{17,20}$/.test(String(id))) UID = String(id); };

  let ramAuthToken = null;
  const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
  XMLHttpRequest.prototype.setRequestHeader = function(name, value) {
    if (String(name).toLowerCase() === 'authorization' && typeof value === 'string' && value.length > 20) {
      ramAuthToken = value;
    }
    return origSetHeader.call(this, name, value);
  };

  
  window.__xelSendAuthedMessage = (cid, text, burnSecs) => {
    if (!ramAuthToken) {
      console.warn('[Xelphryn] Send a normal message once first so RAM auth token is captured.');
      return;
    }
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/v9/channels/' + cid + '/messages', true);
    xhr.setRequestHeader('Content-Type', 'application/json');
    xhr.setRequestHeader('Authorization', ramAuthToken);
    xhr.onload = () => {
      try {
        const created = JSON.parse(xhr.responseText);
        if (created && created.id && burnSecs > 0) {
          setTimeout(() => window.__xelDeleteMessage(cid, created.id), burnSecs * 1000);
        }
      } catch {}
    };
    xhr.send(JSON.stringify({ content: text }));
  };

  
  window.__xelApiGet = async (endpoint) => {
    if (!ramAuthToken) return null;
    const res = await fetch('/api/v9' + endpoint, {
      headers: { Authorization: ramAuthToken },
    });
    return res.ok ? res.json() : null;
  };

  window.__xelDeleteMessage = async (cid, mid) => {
    if (!ramAuthToken || !cid || !mid) return false;
    const res = await fetch('/api/v9/channels/' + cid + '/messages/' + mid, {
      method: 'DELETE',
      headers: { Authorization: ramAuthToken },
    });
    return res.ok;
  };

  window.__xelAudioState = { gain: 1.0, ctx: null, dest: null, gainNode: null };
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    const origGUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async function(constraints) {
      const stream = await origGUM(constraints);
      if (!constraints || !constraints.audio) return stream;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        const src = ctx.createMediaStreamSource(stream);
        const gainNode = ctx.createGain();
        gainNode.gain.value = window.__xelAudioState.gain;
        const dest = ctx.createMediaStreamDestination();
        src.connect(gainNode);
        gainNode.connect(dest);
        window.__xelAudioState.ctx = ctx;
        window.__xelAudioState.gainNode = gainNode;
        window.__xelAudioState.dest = dest;
        return new MediaStream([...dest.stream.getAudioTracks(), ...stream.getVideoTracks()]);
      } catch {
        return stream;
      }
    };
  }


  const whisperPassphrases = new Map();
  const BLOCK_SIZE = 128;

  async function deriveWhisperKeyV2(pass, salt) {
    const enc = new TextEncoder();
    const mat = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 600000, hash: 'SHA-512' },
      mat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  function padPlaintext(plain) {
    const raw = new TextEncoder().encode(plain);
    const totalNeeded = 2 + raw.length;
    const paddedLen = Math.max(BLOCK_SIZE, Math.ceil(totalNeeded / BLOCK_SIZE) * BLOCK_SIZE);
    const buf = crypto.getRandomValues(new Uint8Array(paddedLen));
    buf[0] = (raw.length >> 8) & 0xff;
    buf[1] = raw.length & 0xff;
    buf.set(raw, 2);
    return buf;
  }

  function unpadPlaintext(buf) {
    const len = ((buf[0] << 8) | buf[1]) >>> 0;
    if (2 + len > buf.length) throw new Error('Invalid padding');
    return new TextDecoder().decode(buf.slice(2, 2 + len));
  }

  async function encryptWhisperV2(pass, cid, plain) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveWhisperKeyV2(pass, salt);
    const aad = new TextEncoder().encode('xelphryn-v2:' + String(cid));
    const padded = padPlaintext(plain);
    const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, padded);
    const out = new Uint8Array(16 + 12 + ct.byteLength);
    out.set(salt, 0);
    out.set(iv, 16);
    out.set(new Uint8Array(ct), 28);
    let bin = '';
    for (let i = 0; i < out.length; i++) bin += String.fromCharCode(out[i]);
    return '[XELW2:' + btoa(bin) + ']';
  }

  async function decryptWhisperV2(pass, cid, token) {
    const raw = Uint8Array.from(atob(token.slice(7, -1)), c => c.charCodeAt(0));
    if (raw.length < 44) throw new Error('Truncated token');
    const salt = raw.slice(0, 16);
    const iv = raw.slice(16, 28);
    const ct = raw.slice(28);
    const key = await deriveWhisperKeyV2(pass, salt);
    const aad = new TextEncoder().encode('xelphryn-v2:' + String(cid));
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, ct);
    return unpadPlaintext(new Uint8Array(pt));
  }

  window.__xelSetWhisperKey = async (cid, pass) => { whisperPassphrases.set(String(cid), String(pass)); };
  window.__xelClearWhisperKey = (cid) => { whisperPassphrases.delete(String(cid)); };
  window.__xelHasWhisperKey = (cid) => whisperPassphrases.has(String(cid));
  window.__xelDecryptWhisper = (cid, token) => {
    const pass = whisperPassphrases.get(String(cid));
    if (!pass) return Promise.reject(new Error('No key'));
    return decryptWhisperV2(pass, cid, token);
  };

  async function sign(cid, ts, text) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(UID + ':' + cid + ':' + ts + ':' + text));
    const hex = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
    return '[XEL:' + ts + ':' + hex + ']';
  }

  
  // Capture unfiltered guild channels from Gateway READY & GUILD_CREATE
  window.__xelGatewayGuilds = new Map();
  const OrigWebSocket = window.WebSocket;
  window.WebSocket = function(url, protocols) {
    const wsUrl = String(url || '');
    const ws = protocols !== undefined ? new OrigWebSocket(url, protocols) : new OrigWebSocket(url);
    if (wsUrl.includes('gateway.discord.gg') && typeof DecompressionStream !== 'undefined') {
      let chunks = [];
      ws.addEventListener('message', async (ev) => {
        try {
          if (typeof ev.data === 'string') {
            const pkt = JSON.parse(ev.data);
            if (pkt.t === 'READY' && Array.isArray(pkt.d?.guilds)) {
              for (const g of pkt.d.guilds) {
                if (g?.id && Array.isArray(g.channels)) window.__xelGatewayGuilds.set(String(g.id), g);
              }
            } else if (pkt.t === 'GUILD_CREATE' && pkt.d?.id && Array.isArray(pkt.d.channels)) {
              window.__xelGatewayGuilds.set(String(pkt.d.id), pkt.d);
            }
            return;
          }
          const buf = ev.data instanceof Blob ? await ev.data.arrayBuffer() : ev.data;
          if (!(buf instanceof ArrayBuffer)) return;
          const u8 = new Uint8Array(buf);
          chunks.push(u8);
          // Zlib sync flush suffix: 0x00 0x00 0xff 0xff
          if (u8.length >= 4 && u8[u8.length - 4] === 0x00 && u8[u8.length - 3] === 0x00 && u8[u8.length - 2] === 0xff && u8[u8.length - 1] === 0xff) {
            const combined = new Blob(chunks);
            chunks = [];
            const ds = new DecompressionStream('deflate');
            const text = await new Response(combined.stream().pipeThrough(ds)).text();
            const pkt = JSON.parse(text);
            if (pkt.t === 'READY' && Array.isArray(pkt.d?.guilds)) {
              for (const g of pkt.d.guilds) {
                if (g?.id && Array.isArray(g.channels)) window.__xelGatewayGuilds.set(String(g.id), g);
              }
            } else if (pkt.t === 'GUILD_CREATE' && pkt.d?.id && Array.isArray(pkt.d.channels)) {
              window.__xelGatewayGuilds.set(String(pkt.d.id), pkt.d);
            }
          }
        } catch {
          chunks = [];
        }
      });
    }
    return ws;
  };
  window.WebSocket.prototype = OrigWebSocket.prototype;
  window.WebSocket.CONNECTING = OrigWebSocket.CONNECTING;
  window.WebSocket.OPEN = OrigWebSocket.OPEN;
  window.WebSocket.CLOSING = OrigWebSocket.CLOSING;
  window.WebSocket.CLOSED = OrigWebSocket.CLOSED;

  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function(method, url, ...rest) {
    this.__xelM = String(method || '').toUpperCase();
    this.__xelU = String(url || '');
    return origOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function(body) {
    const match = this.__xelU?.match(/\\/api\\/v\\d+\\/channels\\/(\\d+)\\/messages$/);
    if (this.__xelM === 'POST' && match && typeof body === 'string') {
      try {
        const parsed = JSON.parse(body);
        const text = (parsed?.content || '').trim();
        if (text.startsWith('//')) {
          window.__xelRunSlash?.(match[1], text);
          setTimeout(() => {
            Object.defineProperty(this, 'readyState', { value: 4, configurable: true });
            Object.defineProperty(this, 'status', { value: 200, configurable: true });
            Object.defineProperty(this, 'statusText', { value: 'OK', configurable: true });
            Object.defineProperty(this, 'responseText', { value: JSON.stringify({ id: String(Date.now()) + '00000', channel_id: match[1], content: '', author: { id: UID, username: 'Xelphryn' }, timestamp: new Date().toISOString() }), configurable: true });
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
        const wPass = whisperPassphrases.get(match[1]);
        if (wPass && text && !text.startsWith('[XELW2:')) {
          encryptWhisperV2(wPass, match[1], text).then((cipher) => {
            parsed.content = cipher;
            origSend.call(this, JSON.stringify(parsed));
          });
          return;
        }
        const gated = window.__xelGatedChannel || DEFAULT_CID;
        if (gated && match[1] === gated && text && !text.includes('[XEL:')) {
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
webFrame.executeJavaScript(earlyGateScript).catch((e) => console.error('[Xelphryn] Early gate failed:', e));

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
