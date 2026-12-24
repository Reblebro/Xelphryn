// @name Server X-Ray & Hidden Channels (//channels)
// @description Clean, categorized Server X-Ray modal with true bitmask permission math, role pills, and a Hidden-Only filter.
module.exports = {
  name: 'ServerXRay',
  start() {
    let modal = null;

    function computeChannelAccess(guild, member, ch) {
      const ADMINISTRATOR = 8n;
      const VIEW_CHANNEL = 1024n;
      const roleMap = new Map((guild?.roles || []).map((r) => [r.id, r]));
      const memberRoleIds = new Set([guild.id, ...(member?.roles || [])]);

      let basePerms = 0n;
      for (const rid of memberRoleIds) {
        const r = roleMap.get(rid);
        if (r) basePerms |= BigInt(r.permissions || 0);
      }
      if ((basePerms & ADMINISTRATOR) !== 0n || String(guild.owner_id) === String(member?.user?.id)) {
        return true;
      }

      // Apply @everyone overwrite first
      const overwrites = ch.permission_overwrites || [];
      const everyoneOw = overwrites.find((o) => o.id === guild.id);
      if (everyoneOw) {
        basePerms &= ~BigInt(everyoneOw.deny || 0);
        basePerms |= BigInt(everyoneOw.allow || 0);
      }

      // Apply role overwrites
      let roleAllow = 0n;
      let roleDeny = 0n;
      for (const ow of overwrites) {
        if (ow.type === 0 && ow.id !== guild.id && memberRoleIds.has(ow.id)) {
          roleAllow |= BigInt(ow.allow || 0);
          roleDeny |= BigInt(ow.deny || 0);
        }
      }
      basePerms &= ~roleDeny;
      basePerms |= roleAllow;

      // Apply member-specific overwrite
      const userOw = overwrites.find((o) => o.type === 1 && o.id === member?.user?.id);
      if (userOw) {
        basePerms &= ~BigInt(userOw.deny || 0);
        basePerms |= BigInt(userOw.allow || 0);
      }

      return (basePerms & VIEW_CHANNEL) !== 0n;
    }

    window.__xelOpenServerXRay = async () => {
      if (modal) { modal.remove(); modal = null; return; }
      const m = location.pathname.match(/\/channels\/(\d{17,20})/);
      const gid = m ? m[1] : null;
      if (!gid) return;

      modal = document.createElement('div');
      modal.style.cssText =
        'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:2147483647;' +
        'width:620px;max-width:94vw;max-height:80vh;display:flex;flex-direction:column;' +
        'border-radius:14px;background:rgba(11,13,23,0.98);border:1px solid rgba(124,92,255,0.65);' +
        'box-shadow:0 24px 64px rgba(0,0,0,0.9);color:#eef0fa;font-size:13px;overflow:hidden;';
      modal.innerHTML = '<div style="padding:20px;color:#c5b6ff;font-weight:700">⚡ Scanning server permissions & channels...</div>';
      document.body.appendChild(modal);

      const [guild, restChannels, member] = await Promise.all([
        window.__xelApiGet?.('/guilds/' + gid),
        window.__xelApiGet?.('/guilds/' + gid + '/channels'),
        window.__xelApiGet?.('/users/@me/guilds/' + gid + '/member'),
      ]);

      const gwGuild = window.__xelGatewayGuilds?.get?.(gid);
      const sidebarIds = new Set(Array.from(document.querySelectorAll(`[data-list-item-id^="channels___"]`)).map(el => el.getAttribute("data-list-item-id").replace("channels___", "")));
      const channels = Array.isArray(gwGuild?.channels) && gwGuild.channels.length >= (restChannels?.length || 0)
        ? gwGuild.channels
        : restChannels;

      if (!Array.isArray(channels) || !guild) {
        modal.innerHTML = '<div style="padding:18px;color:#ff8080">Send a message or switch channels once to capture your session token, then run //channels again.</div>';
        setTimeout(() => { modal?.remove(); modal = null; }, 3500);
        return;
      }

      const roleMap = {};
      for (const r of guild.roles || []) roleMap[r.id] = r;

      const categories = new Map();
      for (const c of channels) {
        if (c.type === 4) categories.set(c.id, c);
      }

      const nonCat = channels
        .filter((c) => c.type !== 4)
        .map((c) => ({ ...c, canView: sidebarIds.size ? sidebarIds.has(c.id) : computeChannelAccess(guild, member, c) }))
        .sort((a, b) => (a.position || 0) - (b.position || 0));

      const hiddenCount = nonCat.filter((c) => !c.canView).length;
      let showHiddenOnly = false;

      modal.innerHTML = '';

      const header = document.createElement('div');
      header.style.cssText =
        'padding:14px 18px;background:rgba(124,92,255,0.1);border-bottom:1px solid rgba(124,92,255,0.3);' +
        'display:flex;justify-content:space-between;align-items:center;gap:12px;';

      const titleWrap = document.createElement('div');
      titleWrap.innerHTML =
        `<div style="font-weight:700;font-size:15px;color:#fff">⚡ Server X-Ray · ${guild.name}</div>` +
        `<div style="font-size:11px;color:#a5acc7;margin-top:2px">${nonCat.length} total channels · <span style="color:#c5b6ff;font-weight:700">${hiddenCount} hidden</span></div>`;

      const controls = document.createElement('div');
      controls.style.cssText = 'display:flex;align-items:center;gap:8px;';

      const filterBtn = document.createElement('button');
      filterBtn.textContent = `Hidden Only (${hiddenCount})`;
      filterBtn.style.cssText =
        'padding:5px 10px;border-radius:6px;border:1px solid rgba(124,92,255,0.5);' +
        'background:rgba(124,92,255,0.2);color:#e4dcff;font-size:11px;font-weight:600;cursor:pointer;';

      const closeBtn = document.createElement('button');
      closeBtn.textContent = '✕';
      closeBtn.style.cssText =
        'padding:4px 9px;border-radius:6px;border:1px solid rgba(255,255,255,0.15);' +
        'background:transparent;color:#cfd4e8;font-size:13px;cursor:pointer;';
      closeBtn.onclick = () => { modal.remove(); modal = null; };

      controls.append(filterBtn, closeBtn);
      header.append(titleWrap, controls);

      const list = document.createElement('div');
      list.style.cssText = 'padding:14px 18px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;';

      function renderRows() {
        list.innerHTML = '';
        const filtered = showHiddenOnly ? nonCat.filter((c) => !c.canView) : nonCat;
        if (!filtered.length) {
          list.innerHTML = '<div style="padding:16px;text-align:center;color:#9aa0b8">No channels match this filter.</div>';
          return;
        }

        const VIEW_CHANNEL = 1024n;
        for (const ch of filtered) {
          const row = document.createElement('div');
          row.style.cssText =
            'padding:10px 14px;border-radius:10px;display:flex;flex-direction:column;gap:5px;' +
            (!ch.canView
              ? 'background:rgba(124,92,255,0.14);border:1px solid rgba(124,92,255,0.48);'
              : 'background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.07);');

          const topLine = document.createElement('div');
          topLine.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;';

          const catName = ch.parent_id && categories.get(ch.parent_id)?.name;
          const icon = ch.type === 2 ? '🔊' : ch.type === 15 ? '💬' : ch.type === 5 ? '📢' : '#';
          const left = document.createElement('div');
          left.style.cssText = 'font-weight:700;color:#fff;font-size:13px;display:flex;align-items:center;gap:6px;';
          left.textContent = `${icon} ${ch.name}`;

          if (!ch.canView) {
            const pill = document.createElement('span');
            pill.textContent = 'UNLISTED / ONBOARDING';
            pill.style.cssText = 'font-size:10px;padding:1px 6px;border-radius:4px;background:#7c5cff;color:#fff;font-weight:700;';
            left.appendChild(pill);
          }

          const right = document.createElement('div');
          right.style.cssText = 'font-size:10px;color:#8e96b2;text-transform:uppercase;letter-spacing:0.04em;';
          right.textContent = catName || 'Uncategorized';

          topLine.append(left, right);
          row.appendChild(topLine);

          if (ch.topic) {
            const topicEl = document.createElement('div');
            topicEl.style.cssText = 'font-size:12px;color:#c3c9de;line-height:1.4;';
            topicEl.textContent = ch.topic;
            row.appendChild(topicEl);
          }

          const allowedRoles = [];
          for (const ow of ch.permission_overwrites || []) {
            if (ow.type === 0 && (BigInt(ow.allow || 0) & VIEW_CHANNEL) !== 0n) {
              const r = roleMap[ow.id];
              if (r && r.name !== '@everyone') allowedRoles.push(r);
            }
          }

          if (allowedRoles.length) {
            const rolesWrap = document.createElement('div');
            rolesWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;margin-top:2px;';
            for (const r of allowedRoles) {
              const tag = document.createElement('span');
              const hex = r.color ? '#' + r.color.toString(16).padStart(6, '0') : '#b7a8ff';
              tag.textContent = '@' + r.name;
              tag.style.cssText =
                `font-size:10px;font-weight:600;padding:2px 7px;border-radius:999px;` +
                `background:rgba(255,255,255,0.06);border:1px solid ${hex}66;color:${hex};`;
              rolesWrap.appendChild(tag);
            }
            row.appendChild(rolesWrap);
          }

          list.appendChild(row);
        }
      }

      filterBtn.onclick = () => {
        showHiddenOnly = !showHiddenOnly;
        filterBtn.style.background = showHiddenOnly ? '#7c5cff' : 'rgba(124,92,255,0.2)';
        filterBtn.style.color = '#fff';
        renderRows();
      };

      renderRows();
      modal.append(header, list);
      document.body.appendChild(modal);
    };
  },
  stop() {
    delete window.__xelOpenServerXRay;
  },
};
