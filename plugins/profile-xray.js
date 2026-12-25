// @name Profile X-Ray
// @description Pulls deep UserStore & Snowflake metadata onto every profile modal (exact creation date, flags, accent hex, full-res avatar/banner links).
module.exports = {
  name: 'ProfileXRay',
  start() {
    const DISCORD_EPOCH = 1420070400000n;
    const FLAG_NAMES = [
      [1 << 0, 'Discord Staff'],
      [1 << 1, 'Partner'],
      [1 << 2, 'HypeSquad Events'],
      [1 << 3, 'Bug Hunter Lv1'],
      [1 << 6, 'HypeSquad Bravery'],
      [1 << 7, 'HypeSquad Brilliance'],
      [1 << 8, 'HypeSquad Balance'],
      [1 << 9, 'Early Supporter'],
      [1 << 14, 'Bug Hunter Lv2'],
      [1 << 17, 'Verified Bot Dev'],
      [1 << 18, 'Moderator Alumni'],
      [1 << 22, 'Active Developer'],
    ];

    function decodeSnowflake(id) {
      try {
        return new Date(Number((BigInt(id) >> 22n) + DISCORD_EPOCH));
      } catch {
        return null;
      }
    }

    function decodeFlags(flags) {
      const n = Number(flags || 0);
      const out = [];
      for (const [bit, label] of FLAG_NAMES) {
        if ((n & bit) !== 0) out.push(label);
      }
      return out.length ? out.join(', ') : 'None';
    }

    const UserStore = window.Xelphryn?.webpack?.findStore?.('UserStore');
    const ProfileStore = window.Xelphryn?.webpack?.findStore?.('UserProfileStore');

    function injectCard(modal) {
      if (!modal || modal.querySelector('.xel-xray-card') || modal.querySelector('img[src*="attachments/"], [class*="carouselModal_"], [class*="zoomed_"]') || !modal.querySelector('[class*="userPopout"], [class*="userProfile"], [class*="profilePanel"]') || modal.querySelector('#xel-settings-panel') || /settings/i.test(modal.getAttribute('aria-label') || '') || /settings/i.test(modal.textContent?.slice(0, 120) || '')) return;
      const img = modal.querySelector('img[src*="/avatars/"], img[src*="/banners/"]');
      const match = img?.src?.match(/\/(?:avatars|banners)\/(\d{17,20})\//);
      if (!match) return;

      const userId = match[1];
      const created = decodeSnowflake(userId);
      const user = UserStore?.getUser?.(userId);
      const profile = ProfileStore?.getUserProfile?.(userId);

      const ageDays = created ? Math.floor((Date.now() - created.getTime()) / 86400000) : '?';
      const flags = decodeFlags(user?.publicFlags ?? user?.flags);
      const accent =
        profile?.accentColor != null
          ? '#' + Number(profile.accentColor).toString(16).padStart(6, '0').toUpperCase()
          : 'Default';
      const avatarUrl = user?.avatar
        ? `https://discordapp.com{userId}/${user.avatar}.${user.avatar.startsWith('a_') ? 'gif' : 'png'}?size=4096`
        : img.src.replace(/\?size=\d+/, '?size=4096');
      const bannerUrl = profile?.banner
        ? `https://discordapp.com{userId}/${profile.banner}.${profile.banner.startsWith('a_') ? 'gif' : 'png'}?size=4096`
        : null;

      const card = document.createElement('div');
      card.className = 'xel-xray-card';
      card.style.cssText =
        'margin:12px 16px;padding:12px 14px;border-radius:10px;' +
        'background:rgba(13,15,26,0.96);border:1px solid rgba(124,92,255,0.65);' +
        'color:#e6e8f0;font-size:12px;line-height:1.55;z-index:99999;position:relative;';

      const header = document.createElement('div');
      header.style.cssText = 'font-weight:700;color:#c5b6ff;margin-bottom:6px;';
      header.textContent = '⚡ Xelphryn Profile X-Ray';

      const body = document.createElement('div');
      body.style.whiteSpace = 'pre-wrap';
      body.textContent =
        `Snowflake ID: ${userId}\n` +
        `Created: ${created ? created.toLocaleString() : 'Unknown'} (${ageDays} days ago)\n` +
        `Public Flags: ${flags}\n` +
        `Accent Color: ${accent}\n` +
        `Bot / System: ${user?.bot ? 'Yes' : 'No'}`;

      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;';

      function makeCopyBtn(label, value) {
        const b = document.createElement('button');
        b.textContent = label;
        b.style.cssText =
          'padding:4px 9px;border-radius:5px;border:1px solid rgba(124,92,255,0.55);' +
          'background:rgba(124,92,255,0.24);color:#fff;font-size:11px;font-weight:600;cursor:pointer;';
        b.onclick = async (e) => {
          e.stopPropagation();
          await navigator.clipboard.writeText(value);
          b.textContent = 'Copied!';
          setTimeout(() => (b.textContent = label), 1000);
        };
        return b;
      }

      actions.appendChild(makeCopyBtn('Copy ID', userId));
      actions.appendChild(makeCopyBtn('Copy 4K Avatar', avatarUrl));
      if (bannerUrl) actions.appendChild(makeCopyBtn('Copy 4K Banner', bannerUrl));

      card.append(header, body, actions);

      const noteBox = modal.querySelector('textarea, [class*="note_"]');
      const target = noteBox?.parentElement?.parentElement || modal.querySelector('[class*="body_"], [class*="scroller_"]') || modal;
      target.appendChild(card);
    }

    this._obs = new MutationObserver(() => {
      for (const modal of document.querySelectorAll('[role="dialog"], [aria-modal="true"], [class*="userPopout"], [class*="userProfile"]')) {
        injectCard(modal);
      }
    });
    this._obs.observe(document.body, { childList: true, subtree: true });
  },
  stop() {
    this._obs?.disconnect();
    document.querySelectorAll('.xel-xray-card').forEach((n) => n.remove());
  },
};
