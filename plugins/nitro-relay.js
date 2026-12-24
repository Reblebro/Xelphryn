// @name Freemium Emoji & Sticker Relay
// @description Converts Nitro-locked custom emoji clicks into clean 48x48 inline CDN links so anyone can send them.
module.exports = {
  name: 'FreemiumEmojiRelay',
  start() {
    this._onClick = (e) => {
      const btn = e.target?.closest?.('[data-type="emoji"], [class*="emojiItem_"]');
      if (!btn) return;
      const img = btn.querySelector('img[src*="/emojis/"]');
      if (!img?.src) return;
      // Only intercept if locked (has lock badge or disabled class)
      const isLocked = btn.querySelector('[class*="lock"], [aria-label*="Nitro"]') || btn.className?.includes('Disabled');
      if (!isLocked) return;
      e.preventDefault();
      e.stopPropagation();

      const u = new URL(img.src);
      u.searchParams.set('size', '48');
      u.searchParams.set('quality', 'lossless');
      const box = document.querySelector('[role="textbox"]');
      if (box) {
        box.focus();
        box.dispatchEvent(new InputEvent('beforeinput', {
          inputType: 'insertText',
          data: u.toString() + ' ',
          bubbles: true,
          cancelable: true,
        }));
      }
    };
    document.addEventListener('click', this._onClick, true);
  },
  stop() {
    document.removeEventListener('click', this._onClick, true);
  },
};
