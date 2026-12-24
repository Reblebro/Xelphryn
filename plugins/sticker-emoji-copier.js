// @name Sticker & Emoji Copier
// @description Hover over any custom emoji or sticker to copy its full-res CDN URL or save it locally.
module.exports = {
  name: 'StickerEmojiCopier',
  start() {
    if (window.__xelCopier) return;
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;z-index:999999;display:none;gap:6px;padding:5px 8px;border-radius:8px;background:#0e101c;border:1px solid #7c5cff;box-shadow:0 6px 20px rgba(0,0,0,0.6);font-size:11px;color:#fff;';
    const copyBtn = document.createElement('button');
    copyBtn.textContent = 'Copy URL';
    copyBtn.style.cssText = 'background:#7c5cff;color:#fff;border:none;border-radius:4px;padding:3px 7px;cursor:pointer;font-weight:600;';
    const saveBtn = document.createElement('button');
    saveBtn.textContent = 'Save Asset';
    saveBtn.style.cssText = 'background:rgba(124,92,255,0.22);color:#e6e0ff;border:1px solid #7c5cff;border-radius:4px;padding:3px 7px;cursor:pointer;font-weight:600;';
    bar.append(copyBtn, saveBtn);
    document.body.appendChild(bar);

    let currentUrl = '';
    let currentName = 'asset.png';
    let hideTimer = null;

    copyBtn.onclick = async () => {
      if (!currentUrl) return;
      await navigator.clipboard.writeText(currentUrl);
      copyBtn.textContent = 'Copied!';
      setTimeout(() => (copyBtn.textContent = 'Copy URL'), 1000);
    };

    saveBtn.onclick = async () => {
      if (!currentUrl || !window.XelphrynNative?.saveAsset) return;
      saveBtn.textContent = 'Saving...';
      try {
        await window.XelphrynNative.saveAsset(currentName, currentUrl);
        saveBtn.textContent = 'Saved!';
      } catch {
        saveBtn.textContent = 'Error';
      }
      setTimeout(() => (saveBtn.textContent = 'Save Asset'), 1200);
    };

    bar.onmouseenter = () => clearTimeout(hideTimer);
    bar.onmouseleave = () => (bar.style.display = 'none');

    this._onOver = (e) => {
      const img = e.target?.closest?.('img[src*="/emojis/"], img[src*="/stickers/"], [data-type="sticker"] img');
      if (!img?.src) return;
      clearTimeout(hideTimer);
      const u = new URL(img.src);
      u.searchParams.set('size', '256');
      currentUrl = u.toString();
      const base = (img.alt || 'discord_asset').replace(/[^a-zA-Z0-9_-]/g, '');
      const ext = u.pathname.endsWith('.gif') ? '.gif' : '.png';
      currentName = (base || 'asset') + '_' + Date.now() + ext;
      const r = img.getBoundingClientRect();
      bar.style.left = Math.max(8, r.left) + 'px';
      bar.style.top = Math.max(8, r.top - 34) + 'px';
      bar.style.display = 'flex';
    };

    this._onOut = (e) => {
      if (e.target?.closest?.('img[src*="/emojis/"], img[src*="/stickers/"]')) {
        hideTimer = setTimeout(() => (bar.style.display = 'none'), 350);
      }
    };

    document.addEventListener('mouseover', this._onOver);
    document.addEventListener('mouseout', this._onOut);
    window.__xelCopier = bar;
  },
  stop() {
    document.removeEventListener('mouseover', this._onOver);
    document.removeEventListener('mouseout', this._onOut);
    window.__xelCopier?.remove();
    delete window.__xelCopier;
  },
};
