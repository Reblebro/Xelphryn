// @name Local Command Palette (//whisper, //burn, //studio, //drop)
// @description Discord-style floating autocomplete & live argument hints above the message box for all // commands.
module.exports = {
  name: 'SlashCommands',
  start() {
    if (window.__xelSlashActive) return;
    window.__xelSlashActive = true;

    const style = document.createElement('style');
    style.id = 'xel-slash-style';
    style.textContent = `
      body.xel-popup-open [class*="autocomplete_"],
      body.xel-popup-open [class*="autocompleteInner_"] {
        display: none !important;
      }
    `;
    document.head.appendChild(style);

    const COMMANDS = [
      {
        cmd: '//whisper',
        args: '<passphrase>',
        hint: 'Enter any shared secret key (e.g., //whisper nebula-42) to enable AES-256-GCM encryption.',
        desc: 'Enable AES-256-GCM encryption for this DM/channel',
      },
      {
        cmd: '//whisper-off',
        args: '',
        hint: 'Press Enter to lock decrypted messages back to ciphertext and send plain text.',
        desc: 'Disable Whisper Mode and relock messages',
      },
      {
        cmd: '//burn',
        args: '<seconds> <message>',
        hint: 'Example: //burn 10 secret message — auto-deletes after N seconds (2–300s).',
        desc: 'Send a self-destructing message',
      },
      {
        cmd: '//hyperdrive',
        args: '',
        hint: 'Press Enter to toggle the Xelphryn Hyperdrive FPS, JS Heap RAM, and Media Freezer HUD.',
        desc: 'Open Xelphryn Hyperdrive Performance & FPS HUD',
      },
      {
        cmd: '//studio',
        args: '',
        hint: 'Press Enter to toggle the WebAudio Mic Gain & Local Soundboard deck.',
        desc: 'Open WebAudio Mic Studio & Soundboard',
      },
      {
        cmd: '//drop',
        args: '',
        hint: 'Press Enter to open the Zero-Limit WebRTC P2P File Drop panel.',
        desc: 'Open Zero-Limit P2P File Drop',
      },
      {
        cmd: '//gate',
        args: 'here | <channelId> | off',
        hint: 'Example: //gate here — signs all messages in this channel with HMAC-SHA256.',
        desc: 'Enable cryptographic Xelphryn proof for this channel',
      },
      {
        cmd: '//channels',
        args: '',
        hint: 'Press Enter inside a server to inspect all hidden channels, topics, allowed roles, and active voice users.',
        desc: 'Inspect hidden channels & roles in this server',
      },
      {
        cmd: '//radar',
        args: '',
        hint: 'Press Enter to view tracked friend-list removals and username changes.',
        desc: 'Check Relationship & Friend-List Radar logs',
      },
      {
        cmd: '//xray',
        args: '',
        hint: 'Press Enter in a DM to decode the user’s Snowflake ID & exact account creation date.',
        desc: 'Decode current DM user Snowflake ID & creation date',
      },
      {
        cmd: '//vault',
        args: '<keyword>',
        hint: 'Example: //vault password — searches your local offline Ghost Vault archive.',
        desc: 'Search offline Ghost Vault message archive',
      },
      {
        cmd: '//theme',
        args: '<name|off>',
        hint: 'Example: //theme omnivareth or //theme off — toggles CSS themes live.',
        desc: 'Toggle or switch CSS themes instantly',
      },
      {
        cmd: '//help',
        args: '',
        hint: 'Press Enter to display all local Xelphryn commands.',
        desc: 'List all local Xelphryn commands',
      },
    ];

    function showToast(title, body) {
      document.getElementById('xel-local-toast')?.remove();
      const toast = document.createElement('div');
      toast.id = 'xel-local-toast';
      toast.style.cssText =
        'position:fixed;bottom:88px;right:24px;z-index:2147483647;max-width:440px;padding:12px 16px;' +
        'border-radius:10px;background:rgba(13,15,26,0.98);border:1px solid #7c5cff;' +
        'box-shadow:0 10px 30px rgba(0,0,0,0.75);color:#eef0fa;font-size:13px;line-height:1.45;';
      const h = document.createElement('div');
      h.style.cssText = 'font-weight:700;color:#c5b6ff;margin-bottom:4px;';
      h.textContent = title + ' · Only visible to you';
      const p = document.createElement('div');
      p.style.whiteSpace = 'pre-wrap';
      p.textContent = body;
      toast.append(h, p);
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 7500);
    }

    async function runCommand(cid, raw) {
      const parts = raw.trim().split(/\s+/);
      const cmd = parts[0].toLowerCase();
      const arg = raw.trim().slice(cmd.length).trim();

      if (cmd === '//whisper') {
        if (!arg) return showToast('Whisper Mode', 'Usage: //whisper <your-secret-passphrase>');
        if (window.__xelSetWhisperKey) {
          await window.__xelSetWhisperKey(cid, arg);
          showToast('Whisper Mode Enabled 🔒', 'AES-256-GCM encryption active for this channel.');
        } else {
          showToast('Whisper Mode', 'Enable Whisper Mode in Xelphryn Settings first.');
        }
        return;
      }

      if (cmd === '//whisper-off') {
        window.__xelClearWhisperKey?.(cid);
        showToast('Whisper Mode Disabled', 'Messages in this channel are relocked and will send normally.');
        return;
      }

      if (cmd === '//burn') {
        const sub = arg.split(/\s+/);
        const secs = Math.min(300, Math.max(2, parseInt(sub[0], 10) || 10));
        const bodyText = arg.slice(sub[0]?.length || 0).trim();
        if (!bodyText) return showToast('Burn-After-Reading 🔥', 'Usage: //burn <seconds> <message>');
        showToast('Burn-After-Reading 🔥', 'Self-destructing in ' + secs + 's...');
        window.__xelSendBurnMessage?.(cid, secs, bodyText);
        return;
      }

      if (cmd === '//hyperdrive') {
        window.__xelToggleHyperdriveHud?.();
        return;
      }

      if (cmd === '//studio') {
        window.__xelToggleMicStudio?.();
        return;
      }

      if (cmd === '//drop') {
        window.__xelToggleFileDrop?.(cid);
        return;
      }

      if (cmd === '//gate') {
        const target = arg === 'here' ? cid : arg;
        if (!target) return showToast('Xelphryn Channel Gate', 'Usage: //gate here or //gate off');
        if (target === 'off') {
          window.__xelGatedChannel = '';
          return showToast('Xelphryn Channel Gate', 'Client proof signing disabled.');
        }
        window.__xelGatedChannel = target;
        return showToast('Xelphryn Channel Gate ⚡', 'Now signing all messages in channel ' + target + ' with rolling HMAC-SHA256 proof.');
      }

      if (cmd === '//channels') {
        window.__xelOpenServerXRay?.();
        return;
      }

      if (cmd === '//radar') {
        const data = window.__xelGetRadarEvents?.() || { friendCount: 0, events: [] };
        const body = data.events.length
          ? data.events.join('\n')
          : 'Monitoring ' + data.friendCount + ' friends. No removals or name changes detected yet.';
        return showToast('Relationship Radar 📡', body);
      }

      if (cmd === '//xray') {
        const avatar = document.querySelector('[class*="chat_"] img[src*="/avatars/"], [class*="title_"] img[src*="/avatars/"]');
        const match = avatar?.src?.match(/\/avatars\/(\d{17,20})\//);
        if (!match) return showToast('Profile X-Ray', 'Open a DM or click a profile first to decode a Snowflake ID.');
        const ms = (BigInt(match[1]) >> 22n) + 1420070400000n;
        showToast('Profile X-Ray', 'User ID: ' + match[1] + '\nAccount Created: ' + new Date(Number(ms)).toLocaleString());
        return;
      }

      if (cmd === '//vault') {
        const hits = (window.XelphrynGhostVault?.search(arg) || []).slice(-5).reverse();
        if (!hits.length) return showToast('Ghost Vault', 'No archived messages matched "' + arg + '".');
        const lines = hits.map((h) => '[' + new Date(h.ts).toLocaleTimeString() + '] ' + h.author + ': ' + h.content);
        showToast('Ghost Vault (' + hits.length + ' recent matches)', lines.join('\n'));
        return;
      }

      if (cmd === '//theme') {
        if (!window.XelphrynNative?.getState) return;
        const state = await window.XelphrynNative.getState();
        const disabled = new Set(state.settings.disabledThemes || []);
        if (arg === 'off') {
          state.themes.forEach((t) => disabled.add(t.name));
          await window.XelphrynNative.saveSettings({ ...state.settings, disabledThemes: Array.from(disabled) });
          return showToast('Theme Studio', 'All custom themes disabled.');
        }
        const hit = state.themes.find((t) => t.name.toLowerCase().includes(arg.toLowerCase()));
        if (!hit) return showToast('Theme Studio', 'Available themes: ' + (state.themes.map((t) => t.name).join(', ') || 'none'));
        if (disabled.has(hit.name)) disabled.delete(hit.name);
        else disabled.add(hit.name);
        await window.XelphrynNative.saveSettings({ ...state.settings, disabledThemes: Array.from(disabled) });
        return showToast('Theme Studio', hit.name + ' is now ' + (disabled.has(hit.name) ? 'Disabled' : 'Enabled') + '.');
      }

      if (cmd === '//help') {
        const list = COMMANDS.map((c) => c.cmd + (c.args ? ' ' + c.args : '') + ' — ' + c.desc).join('\n');
        return showToast('Xelphryn Local Commands', list);
      }

      showToast('Unknown Xelphryn Command', 'Type // to see available local commands.');
    }

    window.__xelRunSlash = runCommand;

    const popup = document.createElement('div');
    popup.id = 'xel-slash-popup';
    popup.style.cssText =
      'position:fixed;z-index:2147483647;display:none;flex-direction:column;gap:4px;' +
      'padding:10px;border-radius:12px;background:rgba(12,14,24,0.98);border:1px solid #7c5cff;' +
      'box-shadow:0 14px 40px rgba(0,0,0,0.85);min-width:440px;max-width:640px;font-family:inherit;';
    document.body.appendChild(popup);

    let selectedIdx = 0;
    let currentMatches = [];

    function setOpen(open) {
      popup.style.display = open ? 'flex' : 'none';
      document.body.classList.toggle('xel-popup-open', open);
    }

    function fillBox(box, item) {
      box.focus();
      const cur = (box.innerText || box.textContent || '').replace(/[\uFEFF\u200B]/g, '').trim();
      const suffix = item.cmd.toLowerCase().startsWith(cur.toLowerCase())
        ? item.cmd.slice(cur.length) + (item.args ? ' ' : '')
        : item.cmd + (item.args ? ' ' : '');
      try {
        box.dispatchEvent(new InputEvent('beforeinput', {
          inputType: 'insertText',
          data: suffix,
          bubbles: true,
          cancelable: true,
        }));
      } catch {}
      setTimeout(() => {
        if (item.args) renderHintBar(box, item);
        else setOpen(false);
      }, 15);
    }

    function renderHintBar(box, item) {
      popup.innerHTML = '';
      const bar = document.createElement('div');
      bar.style.cssText = 'padding:6px 10px;border-radius:8px;background:rgba(124,92,255,0.18);border:1px solid rgba(124,92,255,0.4);';
      const top = document.createElement('div');
      top.style.cssText = 'font-weight:700;font-size:13px;color:#ffffff;margin-bottom:3px;display:flex;align-items:center;gap:6px;';
      const cmdSpan = document.createElement('span');
      cmdSpan.style.color = '#b7a8ff';
      cmdSpan.textContent = item.cmd;
      const argSpan = document.createElement('span');
      argSpan.style.cssText = 'background:rgba(124,92,255,0.35);padding:1px 6px;border-radius:4px;font-size:11px;color:#efeaff;';
      argSpan.textContent = item.args || 'no arguments';
      top.append(cmdSpan, argSpan);

      const sub = document.createElement('div');
      sub.style.cssText = 'font-size:12px;color:#cfd4e8;';
      sub.textContent = item.hint;
      bar.append(top, sub);
      popup.appendChild(bar);

      const rect = box.getBoundingClientRect();
      const maxLeft = Math.max(12, window.innerWidth - 520);
      popup.style.left = Math.min(maxLeft, Math.max(12, rect.left)) + 'px';
      const bottomPx = Math.min(window.innerHeight - 80, Math.max(64, window.innerHeight - rect.top + 10));
      popup.style.bottom = bottomPx + 'px';
      setOpen(true);
    }

    function renderList(box, query) {
      const q = query.toLowerCase();
      currentMatches = COMMANDS.filter((c) => c.cmd.startsWith(q) || q === '//');
      if (!currentMatches.length) {
        setOpen(false);
        return;
      }
      if (selectedIdx >= currentMatches.length) selectedIdx = 0;

      popup.innerHTML = '';
      const hdr = document.createElement('div');
      hdr.style.cssText = 'font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#989eb8;padding:0 6px 4px;';
      hdr.textContent = 'Xelphryn Local Commands · ↑↓ Navigate · Tab/Click to Fill';
      popup.appendChild(hdr);

      currentMatches.forEach((item, idx) => {
        const row = document.createElement('div');
        row.style.cssText =
          'padding:7px 10px;border-radius:7px;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:14px;' +
          (idx === selectedIdx ? 'background:rgba(124,92,255,0.3);color:#fff;' : 'color:#d8dcf0;');

        const left = document.createElement('div');
        left.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = item.cmd;
        left.appendChild(nameSpan);
        if (item.args) {
          const pill = document.createElement('span');
          pill.style.cssText = 'font-size:11px;font-weight:600;padding:1px 6px;border-radius:4px;background:rgba(124,92,255,0.28);color:#d7ceff;';
          pill.textContent = item.args;
          left.appendChild(pill);
        }

        const right = document.createElement('div');
        right.style.cssText = 'font-size:11px;color:#9aa0b8;text-align:right;';
        right.textContent = item.desc;

        row.append(left, right);
        row.onmouseenter = () => {
          selectedIdx = idx;
          Array.from(popup.children).slice(1).forEach((el, i) => {
            el.style.background = i === selectedIdx ? 'rgba(124,92,255,0.3)' : 'transparent';
          });
        };
        row.onmousedown = (e) => {
          e.preventDefault();
          e.stopPropagation();
          fillBox(box, item);
        };
        popup.appendChild(row);
      });

      const rect = box.getBoundingClientRect();
      const maxLeft = Math.max(12, window.innerWidth - 520);
      popup.style.left = Math.min(maxLeft, Math.max(12, rect.left)) + 'px';
      const bottomPx = Math.min(window.innerHeight - 80, Math.max(64, window.innerHeight - rect.top + 10));
      popup.style.bottom = bottomPx + 'px';
      setOpen(true);
    }

    const updatePopup = () => {
      const active = document.activeElement;
      const box = active?.closest?.('[role="textbox"]') || (active?.getAttribute?.('role') === 'textbox' ? active : null);
      if (!box) {
        setOpen(false);
        return;
      }
      const raw = (box.innerText || box.textContent || '').replace(/[\uFEFF\u200B]/g, '');
      const trimmed = raw.trimStart();
      if (!trimmed.startsWith('//')) {
        setOpen(false);
        return;
      }
      if (!trimmed.includes(' ')) {
        renderList(box, trimmed);
      } else {
        const cmdWord = trimmed.split(/\s+/)[0].toLowerCase();
        const exact = COMMANDS.find((c) => c.cmd === cmdWord);
        if (exact) renderHintBar(box, exact);
        else setOpen(false);
      }
    };

    this._onInput = () => setTimeout(updatePopup, 0);
    this._onKeyDown = (e) => {
      if (popup.style.display !== 'flex') return;
      const active = document.activeElement;
      const box = active?.closest?.('[role="textbox"]') || active;
      if (!box) return;

      if (e.key === 'ArrowDown' && currentMatches.length) {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectedIdx = (selectedIdx + 1) % currentMatches.length;
        updatePopup();
      } else if (e.key === 'ArrowUp' && currentMatches.length) {
        e.preventDefault();
        e.stopImmediatePropagation();
        selectedIdx = (selectedIdx - 1 + currentMatches.length) % currentMatches.length;
        updatePopup();
      } else if (e.key === 'Tab' && currentMatches.length) {
        e.preventDefault();
        e.stopImmediatePropagation();
        fillBox(box, currentMatches[selectedIdx]);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('input', this._onInput, true);
    document.addEventListener('keyup', this._onInput, true);
    document.addEventListener('keydown', this._onKeyDown, true);
    window.__xelSlashPopup = popup;
  },
  stop() {
    document.removeEventListener('input', this._onInput, true);
    document.removeEventListener('keyup', this._onInput, true);
    document.removeEventListener('keydown', this._onKeyDown, true);
    document.getElementById('xel-slash-style')?.remove();
    document.body.classList.remove('xel-popup-open');
    window.__xelSlashPopup?.remove();
    document.getElementById('xel-local-toast')?.remove();
    window.__xelSlashActive = false;
  },
};
