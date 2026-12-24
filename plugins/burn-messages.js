// @name Burn-After-Reading Messages (//burn)
// @description Sends timed self-destructing messages (encrypted if Whisper is on) that auto-delete after N seconds.
module.exports = {
  name: 'BurnMessages',
  start() {
    // Sync current User ID into preload signer dynamically
    const mod = window.Xelphryn?.webpack?.findByProps?.('getCurrentUser');
    const u = mod?.getCurrentUser?.();
    if (u?.id) window.__xelSetUid?.(u.id);

    window.__xelSendBurnMessage = (cid, secs, text) => {
      window.__xelSendAuthedMessage?.(cid, text, secs);
    };
  },
  stop() {
    delete window.__xelSendBurnMessage;
  },
};
