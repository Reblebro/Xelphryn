'use strict';

function installSettingsUI(win, doc) {
  if (win.__xelphrynUIInstalled) return;
  win.__xelphrynUIInstalled = true;

  const STYLE_ID = 'xelphryn-internal-ui-style';
  const NAV_ID = 'xelphryn-settings-nav-item';
  const PANEL_ID = 'xelphryn-settings-panel';
  let activeTab = 'plugins';
  let editingTheme = '';

  function ensureStyles() {
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${NAV_ID} {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 10px;
        margin: 4px 0;
        border-radius: 6px;
        cursor: pointer;
        font-weight: 600;
        font-size: 14px;
        color: #c9bfff;
        background: linear-gradient(90deg, rgba(124, 92, 255, 0.18), rgba(124, 92, 255, 0.05));
        border: 1px solid rgba(124, 92, 255, 0.38);
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      #${NAV_ID}:hover, #${NAV_ID}.active {
        background: rgba(124, 92, 255, 0.3);
        border-color: #7c5cff;
        color: #ffffff;
      }
      #${NAV_ID} .xel-badge {
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 999px;
        background: rgba(124, 92, 255, 0.38);
        color: #efeaff;
        letter-spacing: 0.04em;
      }
      #${PANEL_ID} {
        padding: 24px 28px 80px;
        color: #e6e8f0;
        max-width: 780px;
        font-family: inherit;
      }
      #${PANEL_ID} h2 {
        margin: 0 0 4px;
        font-size: 22px;
        font-weight: 700;
        color: #ffffff;
      }
      #${PANEL_ID} .xel-sub {
        margin: 0 0 18px;
        font-size: 13px;
        color: #9aa0b8;
      }
      #${PANEL_ID} .xel-tabs {
        display: flex;
        gap: 8px;
        margin-bottom: 18px;
      }
      #${PANEL_ID} .xel-tab {
        padding: 7px 14px;
        border-radius: 6px;
        border: 1px solid rgba(124, 92, 255, 0.25);
        background: rgba(18, 20, 32, 0.7);
        color: #b5bad0;
        font-size: 13px;
        font-weight: 600;
        cursor: pointer;
      }
      #${PANEL_ID} .xel-tab.active {
        background: rgba(124, 92, 255, 0.28);
        border-color: #7c5cff;
        color: #ffffff;
      }
      #${PANEL_ID} .xel-section {
        margin-bottom: 18px;
        padding: 16px;
        border-radius: 10px;
        background: rgba(15, 17, 28, 0.9);
        border: 1px solid rgba(124, 92, 255, 0.25);
      }
      #${PANEL_ID} .xel-section h3 {
        margin: 0 0 12px;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #b7a8ff;
      }
      #${PANEL_ID} .xel-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        padding: 10px 0;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
      }
      #${PANEL_ID} .xel-row:last-child {
        border-bottom: none;
        padding-bottom: 0;
      }
      #${PANEL_ID} .xel-name {
        font-size: 14px;
        font-weight: 600;
        color: #f2f4fa;
      }
      #${PANEL_ID} .xel-meta {
        font-size: 12px;
        color: #8b92ab;
        margin-top: 2px;
      }
      #${PANEL_ID} button.xel-btn {
        min-width: 72px;
        padding: 5px 12px;
        border-radius: 999px;
        border: 1px solid rgba(124, 92, 255, 0.55);
        background: rgba(124, 92, 255, 0.26);
        color: #ffffff;
        font-weight: 600;
        font-size: 11px;
        letter-spacing: 0.02em;
        cursor: pointer;
        flex-shrink: 0;
      }
      #${PANEL_ID} button.xel-btn.off {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.14);
        color: #9aa0b8;
      }
      #${PANEL_ID} input.xel-input, #${PANEL_ID} textarea.xel-editor {
        width: 100%;
        box-sizing: border-box;
        background: #090b12;
        color: #e6e8f0;
        border: 1px solid rgba(124, 92, 255, 0.35);
        border-radius: 6px;
        padding: 8px 10px;
        font-family: monospace;
        font-size: 12px;
      }
      #${PANEL_ID} textarea.xel-editor {
        min-height: 180px;
        resize: vertical;
        margin-top: 8px;
      }
      #${PANEL_ID} .xel-vault-item {
        padding: 8px 10px;
        margin-top: 8px;
        border-radius: 6px;
        background: rgba(9, 11, 18, 0.85);
        border-left: 3px solid #7c5cff;
        font-size: 12px;
      }
    `;
    (doc.head || doc.documentElement).appendChild(style);
  }

  function findSettingsSidebar() {
    const navs = doc.querySelectorAll('nav, [role="tablist"]');
    for (const nav of navs) {
      const text = nav.textContent || '';
      if (text.includes('Appearance') && text.includes('Voice & Video')) {
        return nav;
      }
    }
    return null;
  }

  function findContentContainer(sidebar) {
    const sRect = sidebar.getBoundingClientRect();
    let best = null;
    let bestArea = 0;
    let parent = sidebar.parentElement;
    for (let i = 0; i < 8 && parent; i++) {
      for (const el of parent.querySelectorAll('div, main, section')) {
        if (el.contains(sidebar) || sidebar.contains(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.left >= sRect.right - 20 && r.width > 340 && r.height > 300) {
          const area = r.width * r.height;
          if (area > bestArea && el.children.length > 0) {
            best = el;
            bestArea = area;
          }
        }
      }
      if (best) return best;
      parent = parent.parentElement;
    }
    return null;
  }

  async function renderPanel(container) {
    ensureStyles();
    let panel = doc.getElementById(PANEL_ID);
    if (!panel) {
      panel = doc.createElement('div');
      panel.id = PANEL_ID;
    }
    for (const child of Array.from(container.children)) { if (child.id !== PANEL_ID) child.style.display = 'none'; }
    const topHdr = container.parentElement?.querySelector('h2, [class*="header_"]');
    if (topHdr && !panel.contains(topHdr)) topHdr.style.display = 'none';
    if (!panel.parentElement) container.appendChild(panel);

    let state = {
      configDir: '~/.config/xelphryn',
      settings: { disabledPlugins: [], disabledThemes: [] },
      plugins: [],
      themes: [],
    };
    if (win.XelphrynNative?.getState) {
      try {
        state = await win.XelphrynNative.getState();
      } catch {}
    }

    const disabledPlugins = new Set(state.settings.disabledPlugins || []);
    const disabledThemes = new Set(state.settings.disabledThemes || []);

    panel.innerHTML = '';
    const title = doc.createElement('h2');
    title.textContent = 'Xelphryn';
    const sub = doc.createElement('p');
    sub.className = 'xel-sub';
    sub.textContent = 'Unseen. Unbound. Transformative. · v0.6.0';
    panel.append(title, sub);

    const tabsBar = doc.createElement('div');
    tabsBar.className = 'xel-tabs';
    for (const [id, label] of [
      ['plugins', 'Plugins (' + state.plugins.length + ')'],
      ['themes', 'Theme Studio (' + state.themes.length + ')'],
      ['vault', 'Ghost Vault & Whisper'],
    ]) {
      const tBtn = doc.createElement('button');
      tBtn.className = 'xel-tab' + (activeTab === id ? ' active' : '');
      tBtn.textContent = label;
      tBtn.onclick = () => {
        activeTab = id;
        renderPanel(container);
      };
      tabsBar.appendChild(tBtn);
    }
    panel.appendChild(tabsBar);

    if (activeTab === 'plugins') {
      const sec = doc.createElement('div');
      sec.className = 'xel-section';
      const h3 = doc.createElement('h3');
      h3.textContent = 'Active Modules & Power Plugins';
      sec.appendChild(h3);

      for (const item of state.plugins) {
        const row = doc.createElement('div');
        row.className = 'xel-row';
        const left = doc.createElement('div');
        const nameEl = doc.createElement('div');
        nameEl.className = 'xel-name';
        nameEl.textContent = (item.title || item.name).replace(/\s*\([^)]*\)/g, '').trim();
        const metaEl = doc.createElement('div');
        metaEl.className = 'xel-meta';
        metaEl.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:480px;';
        metaEl.textContent = (item.description || 'Client module').replace(/\s*\([^)]*\)/g, '').split('—')[0].trim();
        left.append(nameEl, metaEl);

        const btn = doc.createElement('button');
        const isEnabled = !disabledPlugins.has(item.name);
        btn.className = 'xel-btn' + (isEnabled ? '' : ' off');
        btn.textContent = isEnabled ? 'Enabled' : 'Disabled';
        btn.onclick = async () => {
          if (disabledPlugins.has(item.name)) disabledPlugins.delete(item.name);
          else disabledPlugins.add(item.name);
          await win.XelphrynNative?.saveSettings({
            disabledPlugins: Array.from(disabledPlugins),
            disabledThemes: Array.from(disabledThemes),
          });
          try {
            const pid = item.name.replace(/\.(c?js)$/, '').toLowerCase().replace(/[^a-z0-9-]+/g, '-');
            if (!disabledPlugins.has(item.name)) {
              const def = win.__xelPluginDefs?.[pid];
              if (def) {
                await win.Xelphryn?.runtime?.enable({
                  id: pid,
                  start: async (api) => { const r = await def.start(api); return typeof r === 'function' ? r : () => def.stop?.(); }
                }, win.Xelphryn);
              }
            } else {
              await win.Xelphryn?.runtime?.disable(pid);
            }
          } catch (e) { console.error('[Xelphryn] Toggle error:', e); }
          renderPanel(container);
        };
        row.append(left, btn);
        sec.appendChild(row);
      }
      panel.appendChild(sec);
    } else if (activeTab === 'themes') {
      const sec = doc.createElement('div');
      sec.className = 'xel-section';
      const h3 = doc.createElement('h3');
      h3.textContent = 'Custom CSS Themes & Live Studio';
      sec.appendChild(h3);

      const newRow = doc.createElement('div');
      newRow.className = 'xel-row';
      const nameInput = doc.createElement('input');
      nameInput.className = 'xel-input';
      nameInput.placeholder = 'new-theme.css';
      const createBtn = doc.createElement('button');
      createBtn.className = 'xel-btn';
      createBtn.textContent = '+ Create';
      createBtn.onclick = async () => {
        let fname = nameInput.value.trim() || 'custom-theme.css';
        if (!fname.endsWith('.css')) fname += '.css';
        await win.XelphrynNative?.saveTheme(fname, '/* ' + fname + ' */\n');
        editingTheme = fname;
        renderPanel(container);
      };
      newRow.append(nameInput, createBtn);
      sec.appendChild(newRow);

      for (const item of state.themes) {
        const row = doc.createElement('div');
        row.className = 'xel-row';
        const left = doc.createElement('div');
        const nameEl = doc.createElement('div');
        nameEl.className = 'xel-name';
        nameEl.textContent = item.name.replace(/\.css$/, '').split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
        const themeSub = doc.createElement('div');
        themeSub.className = 'xel-meta';
        themeSub.textContent = item.name;
        left.appendChild(themeSub);
        left.appendChild(nameEl);

        const actions = doc.createElement('div');
        actions.style.display = 'flex';
        actions.style.gap = '6px';

        const editBtn = doc.createElement('button');
        editBtn.className = 'xel-btn off';
        editBtn.textContent = 'Edit CSS';
        editBtn.onclick = () => {
          editingTheme = editingTheme === item.name ? '' : item.name;
          renderPanel(container);
        };

        const toggleBtn = doc.createElement('button');
        const isEnabled = !disabledThemes.has(item.name);
        toggleBtn.className = 'xel-btn' + (isEnabled ? '' : ' off');
        toggleBtn.textContent = isEnabled ? 'Enabled' : 'Disabled';
        toggleBtn.onclick = async () => {
          if (disabledThemes.has(item.name)) disabledThemes.delete(item.name);
          else disabledThemes.add(item.name);
          await win.XelphrynNative?.saveSettings({
            disabledPlugins: Array.from(disabledPlugins),
            disabledThemes: Array.from(disabledThemes),
          });
          renderPanel(container);
        };

        actions.append(editBtn, toggleBtn);
        row.append(left, actions);
        sec.appendChild(row);
      }

      if (editingTheme && win.XelphrynNative?.readTheme) {
        const editorWrap = doc.createElement('div');
        editorWrap.style.marginTop = '14px';
        const label = doc.createElement('div');
        label.className = 'xel-meta';
        label.textContent = 'Editing: ' + editingTheme;
        const textarea = doc.createElement('textarea');
        textarea.className = 'xel-editor';
        textarea.value = await win.XelphrynNative.readTheme(editingTheme);
        const saveBtn = doc.createElement('button');
        saveBtn.className = 'xel-btn';
        saveBtn.style.marginTop = '8px';
        saveBtn.textContent = 'Save & Hot-Reload CSS';
        saveBtn.onclick = async () => {
          await win.XelphrynNative.saveTheme(editingTheme, textarea.value);
          saveBtn.textContent = 'Saved!';
          setTimeout(() => (saveBtn.textContent = 'Save & Hot-Reload CSS'), 1000);
        };
        editorWrap.append(label, textarea, saveBtn);
        sec.appendChild(editorWrap);
      }
      panel.appendChild(sec);
    } else if (activeTab === 'vault') {
      const whisperSec = doc.createElement('div');
      whisperSec.className = 'xel-section';
      whisperSec.innerHTML =
        '<h3>Whisper Mode (AES-256-GCM E2E Encrypted DMs)</h3>' +
        '<div class="xel-meta">In any DM or channel, send <code>!xelkey your-secret-passphrase</code> to enable AES-256-GCM encryption for that channel, or <code>!xelkey off</code> to disable. Only Xelphryn peers with the matching key can read your messages.</div>';
      panel.appendChild(whisperSec);

      const vaultSec = doc.createElement('div');
      vaultSec.className = 'xel-section';
      const vh3 = doc.createElement('h3');
      vh3.textContent = 'Ghost Vault (Offline Message Archive)';
      vaultSec.appendChild(vh3);

      const searchInput = doc.createElement('input');
      searchInput.className = 'xel-input';
      searchInput.placeholder = 'Search captured messages, edits, or deletions...';
      const listBox = doc.createElement('div');

      function renderVaultItems(q) {
        listBox.innerHTML = '';
        const entries = (win.XelphrynGhostVault?.search(q) || []).slice(-25).reverse();
        if (!entries.length) {
          const empty = doc.createElement('div');
          empty.className = 'xel-meta';
          empty.style.marginTop = '8px';
          empty.textContent = 'No matching archived messages yet.';
          listBox.appendChild(empty);
          return;
        }
        for (const entry of entries) {
          const card = doc.createElement('div');
          card.className = 'xel-vault-item';
          card.textContent =
            '[' +
            new Date(entry.ts).toLocaleTimeString() +
            '] ' +
            (entry.author || 'Unknown') +
            (entry.deleted ? ' [DELETED]' : entry.edited ? ' [EDITED]' : '') +
            ': ' +
            entry.content;
          listBox.appendChild(card);
        }
      }

      searchInput.oninput = () => renderVaultItems(searchInput.value);
      renderVaultItems('');
      vaultSec.append(searchInput, listBox);
      panel.appendChild(vaultSec);
    }
  }

  function injectNavItem() {
    const sidebar = findSettingsSidebar();
    if (!sidebar || doc.getElementById(NAV_ID)) return;
    ensureStyles();

    const item = doc.createElement('div');
    item.id = NAV_ID;
    item.setAttribute('role', 'button');
    item.tabIndex = 0;

    const label = doc.createElement('span');
    label.textContent = 'Xelphryn';
    const badge = doc.createElement('span');
    badge.className = 'xel-badge';
    badge.textContent = 'v0.2';
    item.append(label, badge);

    item.onclick = () => {
      item.classList.add('active');
      const container = findContentContainer(sidebar);
      if (container) renderPanel(container);
    };

    sidebar.addEventListener('click', (e) => {
      if (!item.contains(e.target)) item.classList.remove('active');
    });

    const firstHeader = sidebar.querySelector('[role="separator"], [class*="separator"]');
    if (firstHeader && firstHeader.parentElement) {
      firstHeader.parentElement.insertBefore(item, firstHeader);
    } else {
      sidebar.prepend(item);
    }
  }

  const observer = new MutationObserver(() => injectNavItem());
  if (doc.body) {
    observer.observe(doc.body, { childList: true, subtree: true });
    injectNavItem();
  } else {
    doc.addEventListener(
      'DOMContentLoaded',
      () => {
        observer.observe(doc.body, { childList: true, subtree: true });
        injectNavItem();
      },
      { once: true }
    );
  }
}

module.exports = { installSettingsUI };
