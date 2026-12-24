// @name Anti-Surveillance Shield
// @description Blocks Discord /science analytics telemetry and outbound typing indicators.
module.exports = {
  name: 'AntiSurveillance',
  start() {
    const origFetch = window.fetch.bind(window);
    this._origFetch = origFetch;
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : input?.url || '';
      if (url.includes('/api/v9/science') || url.includes('/api/v10/science') || url.includes('/typing')) {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return origFetch(input, init);
    };
  },
  stop() {
    if (this._origFetch) window.fetch = this._origFetch;
  },
};
