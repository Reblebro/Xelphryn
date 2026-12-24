// @name Force Owner Crown
// @description Forces the gold owner crown badge onto the true server owner in member lists and chat.
module.exports = {
  name: 'ForceOwnerCrown',
  start() {
    const guildOwners = new Map();

    async function resolveOwnerNames(gid) {
      if (guildOwners.has(gid)) return guildOwners.get(gid);
      if (!window.__xelApiGet) return null;
      const guild = await window.__xelApiGet('/guilds/' + gid);
      if (!guild?.owner_id) return null;
      const owner = await window.__xelApiGet('/users/' + guild.owner_id);
      const info = {
        ownerId: guild.owner_id,
        names: new Set([owner?.global_name, owner?.username].filter(Boolean)),
      };
      if (info.names.size) guildOwners.set(gid, info);
      return info;
    }

    const injectCrowns = async () => {
      const m = location.pathname.match(/\/channels\/(\d{17,20})/);
      const gid = m ? m[1] : null;
      if (!gid) return;
      const info = await resolveOwnerNames(gid);
      if (!info?.names?.size) return;

      for (const el of document.querySelectorAll('[role="listitem"] span, [class*="username_"], [class*="name_"]')) {
        if (el.children.length > 0 || el.dataset.xelCrownChecked) continue;
        const txt = (el.textContent || '').trim();
        if (!info.names.has(txt)) continue;
        el.dataset.xelCrownChecked = '1';
        if (el.parentElement?.querySelector('.xel-owner-crown')) continue;
        const crown = document.createElement('span');
        crown.className = 'xel-owner-crown';
        crown.title = 'Server Owner (ID: ' + info.ownerId + ')';
        crown.textContent = ' 👑';
        crown.style.cssText = 'margin-left:4px;font-size:12px;filter:drop-shadow(0 0 4px rgba(250,166,26,0.85));user-select:none;';
        el.after(crown);
      }
    };

    this._obs = new MutationObserver(() => { injectCrowns(); });
    this._obs.observe(document.body, { childList: true, subtree: true });
    this._timer = setInterval(injectCrowns, 1500);
    injectCrowns();
  },
  stop() {
    clearInterval(this._timer);
    this._obs?.disconnect();
    document.querySelectorAll('.xel-owner-crown').forEach((n) => n.remove());
  },
};
