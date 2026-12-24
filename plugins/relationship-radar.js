// @name Relationship Radar (//radar)
// @description Tracks friend list changes locally and alerts you if someone unfriends you or changes their username.
module.exports = {
  name: 'RelationshipRadar',
  start() {
    const knownFriends = new Map();
    const events = [];

    const snapshot = async () => {
      const list = await window.__xelApiGet?.('/users/@me/relationships');
      if (!Array.isArray(list)) return;
      const currentIds = new Set();

      for (const rel of list) {
        if (rel.type !== 1) continue;
        const uid = rel.id;
        const u = rel.user || {};
        currentIds.add(uid);
        const label = `${u.global_name || u.username || uid} (@${u.username || uid})`;
        if (!knownFriends.has(uid)) {
          knownFriends.set(uid, label);
        } else if (knownFriends.get(uid) !== label) {
          events.unshift(`[${new Date().toLocaleTimeString()}] Name change: ${knownFriends.get(uid)} -> ${label}`);
          knownFriends.set(uid, label);
        }
      }

      for (const [uid, oldLabel] of Array.from(knownFriends.entries())) {
        if (!currentIds.has(uid)) {
          events.unshift(`[${new Date().toLocaleTimeString()}] Unfriended / Removed: ${oldLabel}`);
          knownFriends.delete(uid);
        }
      }
    };

    window.__xelGetRadarEvents = () => {
      snapshot();
      return { friendCount: knownFriends.size, events: events.slice(0, 15) };
    };

    this._timer = setInterval(snapshot, 15000);
    setTimeout(snapshot, 2500);
  },
  stop() {
    clearInterval(this._timer);
    delete window.__xelGetRadarEvents;
  },
};
