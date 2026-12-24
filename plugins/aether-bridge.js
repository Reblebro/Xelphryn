// @name ClearLinks & Aether Bridge
// @description Strips tracking parameters (?utm_*, ?si=, fbclid) from shared links before opening.
module.exports = {
  name: 'AetherClearLinks',
  start() {
    const TRACKERS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'si', 'igsh', 'igshid', 'fbclid', 'gclid'];
    this._onClick = (e) => {
      const a = e.target?.closest?.('a[href^="http"]');
      if (!a) return;
      try {
        const u = new URL(a.href);
        let changed = false;
        for (const key of TRACKERS) {
          if (u.searchParams.has(key)) {
            u.searchParams.delete(key);
            changed = true;
          }
        }
        if (changed) a.href = u.toString();
      } catch {}
    };
    document.addEventListener('click', this._onClick, true);
  },
  stop() {
    document.removeEventListener('click', this._onClick, true);
  },
};
