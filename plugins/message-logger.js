// @name Message Logger
// @description Highlights deleted messages in chat so they remain readable during your session.
module.exports = {
  name: 'MessageLogger',
  start() {
    const { webpack } = window.Xelphryn;
    const Dispatcher = webpack.findByProps('dispatch', 'subscribe');
    if (!Dispatcher) return;
    this._onDelete = (event) => {
      if (!event?.id) return;
      const el = document.querySelector('[id^="chat-messages-"][id$="-' + event.id + '"]');
      if (el) {
        el.style.outline = '1px solid rgba(255, 85, 85, 0.55)';
        el.style.background = 'rgba(255, 85, 85, 0.08)';
        el.setAttribute('data-xelphryn-deleted', 'true');
      }
    };
    Dispatcher.subscribe('MESSAGE_DELETE', this._onDelete);
  },
  stop() {
    const Dispatcher = window.Xelphryn?.webpack?.findByProps('dispatch', 'subscribe');
    if (Dispatcher && this._onDelete) {
      Dispatcher.unsubscribe('MESSAGE_DELETE', this._onDelete);
    }
  },
};
