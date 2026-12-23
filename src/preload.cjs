'use strict';
const { contextBridge, ipcRenderer, webFrame } = require('electron');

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
