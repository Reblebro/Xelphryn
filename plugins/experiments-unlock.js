// @name Developer Experiments
// @description Unlocks Discord’s internal Staff & Client Experiments menu locally.
module.exports = {
  name: 'ExperimentsUnlock',
  start() {
    const { webpack } = window.Xelphryn;
    const store = webpack.findStore('ExperimentStore') || webpack.findStore('DeveloperExperimentStore');
    if (store && typeof store.isDeveloper !== 'undefined') {
      try {
        Object.defineProperty(store, 'isDeveloper', { get: () => true, configurable: true });
      } catch {}
    }
  },
  stop() {},
};
