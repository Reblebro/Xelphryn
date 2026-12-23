'use strict';

function createWebpack(win, logger = console) {
  const logErr = typeof logger === "function" ? logger : (...a) => logger?.error?.(...a);
  const factories = new Map();
  const patches = [];
  let wpRequire = null;
  let installed = false;

  function captureChunk(chunk) {
    if (!Array.isArray(chunk)) return;
    const modules = chunk[1];
    if (modules && typeof modules === 'object') {
      for (const id of Object.keys(modules)) {
        if (!factories.has(id)) factories.set(id, modules[id]);
      }
    }
    if (!wpRequire && typeof chunk[2] === 'function') {
      const origExtra = chunk[2];
      chunk[2] = function (req) {
        wpRequire = req;
        return origExtra.apply(this, arguments);
      };
    }
  }

  function install() {
    if (installed) return;
    installed = true;
    const chunkName = 'webpackChunkdiscord_app';
    let chunks = win[chunkName];
    if (!Array.isArray(chunks)) {
      chunks = [];
      win[chunkName] = chunks;
    }
    for (const existing of chunks) captureChunk(existing);

    const origPush = chunks.push.bind(chunks);
    chunks.push = function (chunk) {
      captureChunk(chunk);
      const res = origPush(chunk);
      if (!wpRequire) {
        try {
          origPush([
            [Symbol('xelphryn-probe')],
            {},
            (req) => {
              wpRequire = req;
            },
          ]);
          chunks.pop();
        } catch {}
      }
      return res;
    };
  }

  function* iterExports() {
    const cache = wpRequire?.c;
    if (!cache) return;
    for (const id of Object.keys(cache)) {
      let exp;
      try {
        exp = cache[id]?.exports;
      } catch {
        continue;
      }
      if (!exp || (typeof exp !== 'object' && typeof exp !== 'function')) continue;
      yield { id, exp };
      try {
        if (exp.default && (typeof exp.default === 'object' || typeof exp.default === 'function')) {
          yield { id, exp: exp.default };
        }
      } catch {}
    }
  }

  function find(filter) {
    for (const { exp } of iterExports()) {
      try {
        if (filter(exp)) return exp;
      } catch {}
    }
    return null;
  }

  function findAll(filter) {
    const results = [];
    for (const { exp } of iterExports()) {
      try {
        if (filter(exp)) results.push(exp);
      } catch {}
    }
    return results;
  }

  function findByProps(...props) {
    return find((exp) => props.every((p) => exp[p] !== undefined));
  }

  function findAllByProps(...props) {
    return findAll((exp) => props.every((p) => exp[p] !== undefined));
  }

  function findByCode(...snippets) {
    for (const [id, factory] of factories.entries()) {
      if (typeof factory !== 'function') continue;
      let code = '';
      try {
        code = Function.prototype.toString.call(factory);
      } catch {
        continue;
      }
      if (snippets.every((s) => code.includes(s))) {
        const mod = wpRequire?.c?.[id]?.exports;
        if (mod) return mod.default || mod;
      }
    }
    return null;
  }

  function findStore(name) {
    return find(
      (exp) =>
        typeof exp?.getName === 'function' &&
        exp.getName() === name &&
        typeof exp.addChangeListener === 'function'
    );
  }

  function waitForModule(filter, timeoutMs = 15000) {
    const immediate = find(filter);
    if (immediate) return Promise.resolve(immediate);
    return new Promise((resolve, reject) => {
      const start = Date.now();
      const timer = setInterval(() => {
        const hit = find(filter);
        if (hit) {
          clearInterval(timer);
          resolve(hit);
        } else if (Date.now() - start >= timeoutMs) {
          clearInterval(timer);
          reject(new Error('waitForModule timed out'));
        }
      }, 150);
    });
  }

  function wrapMethod(target, method, kind, callback) {
    if (!target || typeof target[method] !== 'function') {
      throw new Error('Invalid patch target: ' + String(method));
    }
    const original = target[method];
    const wrapped = function (...args) {
      if (kind === 'before') {
        try {
          callback(this, args);
        } catch (err) {
          logErr('[Xelphryn] patchBefore error:', err);
        }
        return original.apply(this, args);
      }
      if (kind === 'after') {
        const ret = original.apply(this, args);
        try {
          const next = callback(this, args, ret);
          return next !== undefined ? next : ret;
        } catch (err) {
          logErr('[Xelphryn] patchAfter error:', err);
          return ret;
        }
      }
      if (kind === 'instead') {
        try {
          return callback(this, args, original.bind(this));
        } catch (err) {
          logErr('[Xelphryn] patchInstead error:', err);
          return original.apply(this, args);
        }
      }
      return original.apply(this, args);
    };
    wrapped.__xelphrynOriginal = original;
    target[method] = wrapped;
    const record = { target, method, original, wrapped };
    patches.push(record);
    return () => {
      if (target[method] === wrapped) target[method] = original;
    };
  }

  return Object.freeze({
    install,
    find,
    findAll,
    findByProps,
    findAllByProps,
    findByCode,
    findStore,
    waitForModule,
    patchBefore: (t, m, cb) => wrapMethod(t, m, 'before', cb),
    patchAfter: (t, m, cb) => wrapMethod(t, m, 'after', cb),
    patchInstead: (t, m, cb) => wrapMethod(t, m, 'instead', cb),
    unpatchAll() {
      while (patches.length) {
        const { target, method, original, wrapped } = patches.pop();
        if (target[method] === wrapped) target[method] = original;
      }
    },
  });
}

module.exports = { createWebpack };
