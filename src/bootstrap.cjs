'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const ALLOWED_ORIGINS = new Set([
  'https://discord.com',
  'https://discord.com',
  'https://discord.com',
]);

function isAuthorizedFrame(event) {
  const frame = event?.senderFrame;
  const mainFrame = event?.sender?.mainFrame;
  if (!frame || !mainFrame || frame !== mainFrame) return false;
  try {
    const parsed = new URL(frame.url);
    return ALLOWED_ORIGINS.has(parsed.origin);
  } catch {
    return false;
  }
}

function getConfigDir() {
  const base =
    process.platform === 'win32'
      ? process.env.APPDATA || os.homedir()
      : path.join(os.homedir(), '.config');
  return path.join(base, 'xelphryn');
}

function readSettings(configDir) {
  const file = path.join(configDir, 'settings.json');
  try {
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    return {
      disabledThemes: Array.isArray(raw.disabledThemes) ? raw.disabledThemes : [],
      disabledPlugins: Array.isArray(raw.disabledPlugins) ? raw.disabledPlugins : [],
    };
  } catch {
    return { disabledThemes: [], disabledPlugins: [] };
  }
}

function writeSettings(configDir, next) {
  fs.mkdirSync(configDir, { recursive: true, mode: 0o700 });
  const file = path.join(configDir, 'settings.json');
  const clean = {
    disabledThemes: Array.isArray(next?.disabledThemes) ? next.disabledThemes.map(String) : [],
    disabledPlugins: Array.isArray(next?.disabledPlugins) ? next.disabledPlugins.map(String) : [],
  };
  fs.writeFileSync(file, JSON.stringify(clean, null, 2) + '\n', { mode: 0o600 });
  return clean;
}

function readThemes(configDir) {
  const dir = path.join(configDir, 'themes');
  const settings = readSettings(configDir);
  const disabled = new Set(settings.disabledThemes);
  let total = '';
  const list = [];
  if (!fs.existsSync(dir)) return { css: total, list };

  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith('.css')) continue;
    const file = path.join(dir, name);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > 262144) continue;
    const enabled = !disabled.has(name);
    list.push({ name, enabled });
    if (!enabled) continue;
    total += fs.readFileSync(file, 'utf8') + '\n';
    if (total.length > 1048576) break;
  }
  return { css: total, list };
}

function parsePluginMeta(filename, raw) {
  const nameMatch = raw.match(/^\/\/\s*@name\s+(.+)$/m);
  const descMatch = raw.match(/^\/\/\s*@description\s+(.+)$/m);
  const fallbackTitle = filename
    .replace(/\.(c?js)$/, '')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
  return {
    title: nameMatch ? nameMatch[1].trim() : fallbackTitle,
    description: descMatch ? descMatch[1].trim() : 'Custom Xelphryn user module.',
  };
}

function readPlugins(configDir) {
  const dir = path.join(configDir, 'plugins');
  const settings = readSettings(configDir);
  const disabled = new Set(settings.disabledPlugins);
  const plugins = [];
  if (!fs.existsSync(dir)) return plugins;

  for (const name of fs.readdirSync(dir).sort()) {
    if (!name.endsWith('.js') && !name.endsWith('.cjs')) continue;
    const file = path.join(dir, name);
    const stat = fs.lstatSync(file);
    if (!stat.isFile() || stat.size > 262144) continue;
    const raw = fs.readFileSync(file, 'utf8');
    const meta = parsePluginMeta(name, raw);
    const enabled = !disabled.has(name);
    plugins.push({
      name,
      title: meta.title,
      description: meta.description,
      enabled,
      code: enabled ? raw : '',
    });
  }
  return plugins;
}

function buildRendererBundle(baseDir, configDir) {
  const sources = ['webpack', 'theme', 'runtime', 'ui'].map((name) =>
    fs.readFileSync(path.join(baseDir, name + '.cjs'), 'utf8')
  );
  const plugins = readPlugins(configDir).filter((p) => p.enabled);

  const pluginLoader = plugins
    .map((p) => {
      const id = p.name.replace(/\.(c?js)$/, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      return (
        '(async()=>{if(document.readyState==="loading")await new Promise(r=>document.addEventListener("DOMContentLoaded",r,{once:true}));try{' +
        'const module={exports:{}};const exports=module.exports;' +
        '(function(Xelphryn,module,exports){' +
        p.code +
        '\n})(window.Xelphryn,module,exports);' +
        'const def=module.exports?.default||module.exports;' +
        'if(def&&typeof def.start==="function"){' +
        'window.__xelPluginDefs=window.__xelPluginDefs||{};' +
        'window.__xelPluginDefs[' + JSON.stringify(id) + ']=def;' +
        'await window.Xelphryn.runtime.enable({' +
        'id:' + JSON.stringify(id) + ',' +
        'start:async(api)=>{const ret=await def.start(api);return typeof ret==="function"?ret:()=>def.stop?.();}' +
        '},window.Xelphryn);' +
        '}' +
        '}catch(e){console.error("[Xelphryn] Plugin failed:",' +
        JSON.stringify(p.name) +
        ',e);}})();'
      );
    })
    .join('');

  return (
    '(()=>{if(window.Xelphryn)return;const modules={};' +
    sources
      .map(
        (source, i) =>
          '{const module={exports:{}};{' + source + '};modules[' + i + ']=module.exports;}'
      )
      .join('') +
    'const webpack=modules[0].createWebpack(window);webpack.install();' +
    'Object.defineProperty(window,"Xelphryn",{value:Object.freeze({webpack,runtime:new modules[2].Runtime(),updateTheme:css=>modules[1].updateTheme(document,css)}),enumerable:false,configurable:false,writable:false});modules[3].installSettingsUI(window,document);' +
    pluginLoader +
    '})()'
  );
}

function attachSessionPreload(ses, preloadPath) {
  if (!ses || ses.__xelphrynAttached) return;
  ses.__xelphrynAttached = true;
  if (typeof ses.registerPreloadScript === 'function') {
    ses.registerPreloadScript({
      type: 'frame',
      id: 'xelphryn-preload',
      filePath: preloadPath,
    });
  } else if (typeof ses.setPreloads === 'function' && typeof ses.getPreloads === 'function') {
    const existing = ses.getPreloads();
    if (!existing.includes(preloadPath)) {
      ses.setPreloads([...existing, preloadPath]);
    }
  }
}

function installMainHooks(electron, baseDir) {
  const { app, ipcMain, session, BrowserWindow } = electron;
  const preloadPath = path.join(baseDir, 'preload.cjs');
  const configDir = getConfigDir();
  const themeDir = path.join(configDir, 'themes');
  const pluginDir = path.join(configDir, 'plugins');

  function broadcastThemes() {
    let css = '';
    try {
      css = readThemes(configDir).css;
    } catch {
      return;
    }
    for (const win of BrowserWindow.getAllWindows()) {
      const wc = win.webContents;
      if (!wc || wc.isDestroyed()) continue;
      try {
        const origin = new URL(wc.getURL()).origin;
        if (ALLOWED_ORIGINS.has(origin)) {
          wc.send('xelphryn:theme-css', css);
        }
      } catch {}
    }
  }

  ipcMain.on('xelphryn:sync-bootstrap', (event) => {
    if (!isAuthorizedFrame(event)) {
      event.returnValue = null;
      return;
    }
    let css = '';
    try {
      css = readThemes(configDir).css;
    } catch {}
    event.returnValue = {
      bundle: buildRendererBundle(baseDir, configDir),
      css,
    };
  });

  ipcMain.handle('xelphryn:get-state', (event) => {
    if (!isAuthorizedFrame(event)) throw Error('Unauthorized frame');
    return {
      configDir,
      settings: readSettings(configDir),
      themes: readThemes(configDir).list,
      plugins: readPlugins(configDir).map(({ name, title, description, enabled }) => ({ name, title, description, enabled })),
    };
  });

  ipcMain.handle('xelphryn:save-settings', (event, next) => {
    if (!isAuthorizedFrame(event)) throw Error('Unauthorized frame');
    const saved = writeSettings(configDir, next);
    broadcastThemes();
    return saved;
  });


  ipcMain.handle('xelphryn:read-theme', (event, name) => {
    if (!isAuthorizedFrame(event)) throw Error('Unauthorized frame');
    const safe = path.basename(String(name || ''));
    if (!safe.endsWith('.css')) throw Error('Invalid theme name');
    const file = path.join(themeDir, safe);
    return fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  });

  ipcMain.handle('xelphryn:save-theme', (event, name, cssText) => {
    if (!isAuthorizedFrame(event)) throw Error('Unauthorized frame');
    const safe = path.basename(String(name || '')).replace(/[^a-zA-Z0-9._-]/g, '-');
    if (!safe.endsWith('.css') || safe.length > 64) throw Error('Invalid theme filename');
    fs.mkdirSync(themeDir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(path.join(themeDir, safe), String(cssText || ''), { mode: 0o600 });
    broadcastThemes();
    return safe;
  });

  ipcMain.handle('xelphryn:save-asset', async (event, filename, url) => {
    if (!isAuthorizedFrame(event)) throw Error('Unauthorized frame');
    const parsed = new URL(String(url || ''));
    if (parsed.protocol !== 'https:' || !/(discord(app)?\.com|discordapp\.net)$/.test(parsed.hostname)) {
      throw Error('Untrusted CDN host');
    }
    const assetsDir = path.join(configDir, 'assets');
    fs.mkdirSync(assetsDir, { recursive: true, mode: 0o700 });
    const safe = path.basename(String(filename || 'asset.png')).replace(/[^a-zA-Z0-9._-]/g, '_');
    const res = await fetch(parsed.toString());
    if (!res.ok) throw Error('Download failed: ' + res.status);
    const buf = Buffer.from(await res.arrayBuffer());
    const dest = path.join(assetsDir, safe);
    fs.writeFileSync(dest, buf, { mode: 0o600 });
    return dest;
  });

  app.on('session-created', (ses) => {
    attachSessionPreload(ses, preloadPath);
  });

  app.whenReady().then(() => {
    attachSessionPreload(session.defaultSession, preloadPath);
    try {
      fs.mkdirSync(themeDir, { recursive: true, mode: 0o700 });
      fs.mkdirSync(pluginDir, { recursive: true, mode: 0o700 });
      let timer;
      const trigger = () => {
        clearTimeout(timer);
        timer = setTimeout(broadcastThemes, 75);
      };
      fs.watch(themeDir, trigger);
      fs.watch(configDir, (_evt, filename) => {
        if (filename === 'settings.json') trigger();
      });
    } catch {}
  });
}

if (process.versions?.electron) {
  const electron = require('electron');
  installMainHooks(electron, __dirname);
  require('../xelphryn-original/app.asar');
}

module.exports = {
  isAuthorizedFrame,
  buildRendererBundle,
  attachSessionPreload,
  installMainHooks,
  readSettings,
  writeSettings,
};
