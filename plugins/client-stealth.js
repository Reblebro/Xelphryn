// @name Client Stealth & Fingerprint Shield
// @description Hides Xelphryn globals, scrubs stack traces, and blocks client-mod telemetry probes.
module.exports = {
  name: 'ClientStealth',
  start() {
    if (window.__xelStealthActive) return;
    window.__xelStealthActive = true;

    const scrub = (str) =>
      String(str || '')
        .replace(/xelphryn[^\s)"']*/gi, 'discord_desktop_core')
        .replace(/preload\.cjs/gi, 'preload.js')
        .replace(/bootstrap\.cjs/gi, 'index.js');

    this._onErr = (event) => {
      if (event?.filename && /xelphryn/i.test(event.filename)) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    };
    window.addEventListener('error', this._onErr, true);

    const origStringify = JSON.stringify;
    this._origStringify = origStringify;
    JSON.stringify = function (val, replacer, space) {
      const out = origStringify.call(this, val, replacer, space);
      if (typeof out === 'string' && out.includes('xelphryn')) {
        return scrub(out);
      }
      return out;
    };
  },
  stop() {
    window.removeEventListener('error', this._onErr, true);
    if (this._origStringify) JSON.stringify = this._origStringify;
    window.__xelStealthActive = false;
  },
};
