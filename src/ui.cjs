'use strict';

function installSettingsUI(win, doc) {
  if (win.__xelphrynUIInstalled) return;
  win.__xelphrynUIInstalled = true;

  const STYLE_ID = 'xelphryn-internal-ui-style';
  const NAV_ID = 'xelphryn-settings-nav-item';
  const PANEL_ID = 'xelphryn-settings-panel';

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
        background: linear-gradient(90deg, rgba(124, 92, 255, 0.16), rgba(124, 92, 255, 0.04));
        border: 1px solid rgba(124, 92, 255, 0.35);
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      #${NAV_ID}:hover, #${NAV_ID}.active {
        background: rgba(124, 92, 255, 0.28);
        border-color: #7c5cff;
        color: #ffffff;
      }
      #${NAV_ID} .xel-badge {
        font-size: 10px;
        padding: 2px 6px;
        border-radius: 999px;
        background: rgba(124, 92, 255, 0.35);
        color: #efeaff;
        letter-spacing: 0.04em;
      }
      #${PANEL_ID} {
        padding: 24px 28px 60px;
        color: #e6e8f0;
        max-width: 740px;
        font-family: inherit;
      }
      #${PANEL_ID} h2 {
        margin: 0 0 4px;
        font-size: 22px;
        font-weight: 700;
        color: #ffffff;
      }
      #${PANEL_ID} .xel-sub {
        margin: 0 0 20px;
        font-size: 13px;
        color: #9aa0b8;
      }
      #${PANEL_ID} .xel-section {
        margin-bottom: 22px;
        padding: 16px;
        border-radius: 10px;
        background: rgba(18, 20, 32, 0.85);
        border: 1px solid rgba(124, 92, 255, 0.25);
      }
      #${PANEL_ID} .xel-section h3 {
        margin: 0 0 12px;
        font-size: 13px;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: #b7a8ff;
      }
      #${PANEL_ID} .xel-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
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
      #${PANEL_ID} button.xel-toggle {
        padding: 6px 14px;
        border-radius: 6px;
        border: 1px solid rgba(124, 92, 255, 0.45);
        background: rgba(124, 92, 255, 0.2);
        color: #ffffff;
        font-weight: 600;
        font-size: 12px;
        cursor: pointer;
      }
      #${PANEL_ID} button.xel-toggle.off {
        background: rgba(255, 255, 255, 0.06);
        border-color: rgba(255, 255, 255, 0.14);
        color: #9aa0b8;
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
    panel.innerHTML = '<h2>Xelphryn Settings</h2><p class="xel-sub">Unseen. Unbound. Transformative. · v0.1.0</p><div class="xel-section">Loading state...</div>';
    container.innerHTML = '';
    container.appendChild(panel);

    let state = { configDir: '~/.config/xelphryn', settings: { disabledPlugins: [], disabledThemes: [] }, plugins: [], themes: [] };
    if (win.XelphrynNative?.getState) {
      try {
        state = await win.XelphrynNative.getState();
      } catch (e) {
        console.error('[Xelphryn] Failed to load state:', e);
      }
    }

    const disabledPlugins = new Set(state.settings.disabledPlugins || []);
    const disabledThemes = new Set(state.settings.disabledThemes || []);

    panel.innerHTML = '';
    const title = doc.createElement('h2');
    title.textContent = 'Xelphryn';
    const sub = doc.createElement('p');
    sub.className = 'xel-sub';
    sub.textContent = 'Unseen. Unbound. Transformative. · Config: ' + state.configDir;
    panel.append(title, sub);

    function makeSection(heading, items, disabledSet, keyName, onToggleRuntime) {
      const sec = doc.createElement('div');
      sec.className = 'xel-section';
      const h3 = doc.createElement('h3');
      h3.textContent = heading;
      sec.appendChild(h3);

      if (!items.length) {
        const empty = doc.createElement('div');
        empty.className = 'xel-meta';
        empty.textContent = 'No files found yet.';
        sec.appendChild(empty);
        return sec;
      }

      for (const item of items) {
        const row = doc.createElement('div');
        row.className = 'xel-row';

        const left = doc.createElement('div');
        const nameEl = doc.createElement('div');
        nameEl.className = 'xel-name';
        nameEl.textContent = item.name;
        const metaEl = doc.createElement('div');
        metaEl.className = 'xel-meta';
        metaEl.textContent = !disabledSet.has(item.name) ? 'Active' : 'Disabled';
        left.append(nameEl, metaEl);

        const btn = doc.createElement('button');
        const isEnabled = !disabledSet.has(item.name);
        btn.className = 'xel-toggle' + (isEnabled ? '' : ' off');
        btn.textContent = isEnabled ? 'Enabled' : 'Disabled';
        btn.onclick = async () => {
          if (disabledSet.has(item.name)) disabledSet.delete(item.name);
          else disabledSet.add(item.name);
          const nextSettings = {
            disabledPlugins: Array.from(disabledPlugins),
            disabledThemes: Array.from(disabledThemes),
          };
          if (win.XelphrynNative?.saveSettings) {
            await win.XelphrynNative.saveSettings(nextSettings);
          }
          if (onToggleRuntime) onToggleRuntime(item.name, !disabledSet.has(item.name));
          renderPanel(container);
        };

        row.append(left, btn);
        sec.appendChild(row);
      }
      return sec;
    }

    panel.appendChild(
      makeSection('Plugins', state.plugins, disabledPlugins, 'disabledPlugins', (name, enabled) => {
        try {
          if (enabled) win.Xelphryn?.runtime?.start(name);
          else win.Xelphryn?.runtime?.stop(name);
        } catch (e) {
          console.error('[Xelphryn] Runtime toggle error:', e);
        }
      })
    );

    panel.appendChild(makeSection('CSS Themes', state.themes, disabledThemes, 'disabledThemes', null));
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
    badge.textContent = 'v0.1';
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
    doc.addEventListener('DOMContentLoaded', () => {
      observer.observe(doc.body, { childList: true, subtree: true });
      injectNavItem();
    }, { once: true });
  }
}

module.exports = { installSettingsUI };
