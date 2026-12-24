// @name Ghost Vault
// @description Captures live messages, edits, and deletions into a searchable offline archive.
module.exports = {
  name: 'GhostVault',
  start() {
    const entries = [];
    window.XelphrynGhostVault = {
      search(q) {
        const needle = String(q || '').toLowerCase();
        if (!needle) return entries;
        return entries.filter(
          (e) =>
            e.content.toLowerCase().includes(needle) ||
            (e.author && e.author.toLowerCase().includes(needle))
        );
      },
    };

    const Dispatcher = window.Xelphryn.webpack.findByProps('dispatch', 'subscribe');
    if (!Dispatcher) return;

    this._onCreate = (ev) => {
      const m = ev?.message;
      if (!m?.id || !m?.content) return;
      entries.push({
        id: m.id,
        ts: Date.now(),
        author: m.author?.username || 'User',
        content: m.content,
        edited: false,
        deleted: false,
      });
      if (entries.length > 5000) entries.shift();
    };

    this._onUpdate = (ev) => {
      const m = ev?.message;
      if (!m?.id || !m?.content) return;
      const prev = entries.find((x) => x.id === m.id);
      if (prev) {
        entries.push({
          id: m.id,
          ts: Date.now(),
          author: prev.author,
          content: prev.content + ' -> ' + m.content,
          edited: true,
          deleted: false,
        });
      }
    };

    this._onDelete = (ev) => {
      if (!ev?.id) return;
      const prev = entries.find((x) => x.id === ev.id);
      if (prev) prev.deleted = true;
    };

    Dispatcher.subscribe('MESSAGE_CREATE', this._onCreate);
    Dispatcher.subscribe('MESSAGE_UPDATE', this._onUpdate);
    Dispatcher.subscribe('MESSAGE_DELETE', this._onDelete);
  },
  stop() {
    const Dispatcher = window.Xelphryn?.webpack?.findByProps('dispatch', 'subscribe');
    if (Dispatcher) {
      Dispatcher.unsubscribe('MESSAGE_CREATE', this._onCreate);
      Dispatcher.unsubscribe('MESSAGE_UPDATE', this._onUpdate);
      Dispatcher.unsubscribe('MESSAGE_DELETE', this._onDelete);
    }
  },
};
