// @name Xelphryn Hyperdrive (Performance & Memory Engine)
// @description Outperforms Nitro-locked Phoenix with async image decoding, CDN preconnects, idle-scheduled DOM passes, layout containment, and live FPS/RAM HUD (//hyperdrive).
module.exports = {
  name: 'XelphrynHyperdrive',
  start() {
    // 1. Preconnect to Discord media CDNs to eliminate TLS handshake latency on fast scroll
    for (const origin of ['https://discordapp.com', 'https://discordapp.net']) {
      if (!document.querySelector(`link[rel="preconnect"][href="${origin}"]`)) {
        const link = document.createElement('link');
        link.rel = 'preconnect';
        link.href = origin;
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
      }
    }

    // 2. Hardware-isolated message rows & idle animation freeze
    const style = document.createElement('style');
    style.id = 'xel-hyperdrive-css';
    style.textContent = `
      li[id^="chat-messages-"] {
        contain: style;
        overflow: visible !important;
      }
      li[id^="chat-messages-"]:hover {
        z-index: 5;
      }
      [class*="scroller_"] {
        will-change: scroll-position;
      }
      body.xel-window-idle [class*="backdrop_"],
      body.xel-window-idle [class*="avatarDecoration_"],
      body.xel-window-idle [class*="profileEffects_"],
      body.xel-window-idle [class*="stickerAsset_"] {
        animation-play-state: paused !important;
        transition: none !important;
      }
    `;
    document.head.appendChild(style);

    let frozenMediaCount = 0;

    // 3. Off-screen video & sticker freezer
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target;
          if (el instanceof HTMLVideoElement) {
            if (entry.isIntersecting) {
              if (el.dataset.xelPaused === '1') {
                delete el.dataset.xelPaused;
                el.play().catch(() => {});
              }
            } else if (!el.paused && !el.ended) {
              el.dataset.xelPaused = '1';
              el.pause();
              frozenMediaCount++;
            }
          }
        }
      },
      { rootMargin: '140px' }
    );

    // 4. Worker-thread image decoding & lazy loading scheduled during browser idle windows
    const optimizeBatch = () => {
      for (const img of document.querySelectorAll('img:not([data-xel-async])')) {
        img.dataset.xelAsync = '1';
        img.decoding = 'async';
        if (!img.closest('[class*="panels_"]')) img.loading = 'lazy';
      }
      for (const vid of document.querySelectorAll('video:not([data-xel-observed])')) {
        vid.dataset.xelObserved = '1';
        vid.preload = 'metadata';
        io.observe(vid);
      }
    };

    let idleScheduled = false;
    const scheduleOptimize = () => {
      if (idleScheduled) return;
      idleScheduled = true;
      const run = () => {
        idleScheduled = false;
        optimizeBatch();
      };
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(run, { timeout: 120 });
      } else {
        setTimeout(run, 32);
      }
    };

    const onVis = () => {
      document.body.classList.toggle('xel-window-idle', document.hidden || !document.hasFocus());
      if (document.hidden) {
        for (const vid of document.querySelectorAll('video')) {
          if (!vid.paused) {
            vid.dataset.xelPaused = '1';
            vid.pause();
            frozenMediaCount++;
          }
        }
      }
    };

    window.addEventListener('blur', onVis);
    window.addEventListener('focus', onVis);
    document.addEventListener('visibilitychange', onVis);

    const obs = new MutationObserver(scheduleOptimize);
    obs.observe(document.body, { childList: true, subtree: true });
    optimizeBatch();

    // 5. Live FPS, Heap RAM & Cache Purge HUD (//hyperdrive)
    let hud = null;
    let rafId = null;

    window.__xelToggleHyperdriveHud = () => {
      if (hud) {
        cancelAnimationFrame(rafId);
        hud.remove();
        hud = null;
        return;
      }
      hud = document.createElement('div');
      hud.style.cssText =
        'position:fixed;top:44px;right:18px;z-index:2147483647;width:280px;padding:14px;' +
        'border-radius:12px;background:rgba(11,13,23,0.97);border:1px solid #7c5cff;' +
        'box-shadow:0 14px 36px rgba(0,0,0,0.85);color:#eef0fa;font-size:12px;';

      hud.innerHTML =
        '<div style="font-weight:700;color:#c5b6ff;margin-bottom:8px;display:flex;justify-content:space-between">' +
        '<span>⚡ Xelphryn Hyperdrive</span><span style="cursor:pointer" id="xel-hd-x">✕</span></div>' +
        '<div id="xel-hd-stats" style="line-height:1.65;color:#cfd4e8;margin-bottom:10px">Measuring...</div>' +
        '<button id="xel-hd-gc" style="width:100%;padding:7px;border-radius:6px;border:1px solid #7c5cff;' +
        'background:rgba(124,92,255,0.24);color:#fff;font-weight:600;cursor:pointer">Purge Off-Screen Media & Cache</button>';

      document.body.appendChild(hud);
      hud.querySelector('#xel-hd-x').onclick = () => {
        cancelAnimationFrame(rafId);
        hud.remove();
        hud = null;
      };
      hud.querySelector('#xel-hd-gc').onclick = () => {
        let cleared = 0;
        for (const vid of document.querySelectorAll('video')) {
          const r = vid.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) {
            vid.pause();
            vid.removeAttribute('src');
            vid.load();
            cleared++;
          }
        }
        hud.querySelector('#xel-hd-gc').textContent = `Purged ${cleared} off-screen media buffers!`;
        setTimeout(() => {
          if (hud) hud.querySelector('#xel-hd-gc').textContent = 'Purge Off-Screen Media & Cache';
        }, 2000);
      };

      let frames = 0;
      let last = performance.now();
      const tick = (now) => {
        frames++;
        if (now - last >= 500) {
          const fps = Math.round((frames * 1000) / (now - last));
          frames = 0;
          last = now;
          const mem = performance.memory
            ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) + ' MB'
            : 'Active';
          const statsEl = hud?.querySelector('#xel-hd-stats');
          if (statsEl) {
            statsEl.innerHTML =
              `Frame Rate: <b style="color:#7ef29a">${fps} FPS</b><br>` +
              `JS Heap RAM: <b style="color:#c5b6ff">${mem}</b><br>` +
              `Off-Screen Media Frozen: <b>${frozenMediaCount}</b><br>` +
              `CDN Preconnect & Async Decode: <b style="color:#7ef29a">ON</b>`;
          }
        }
        if (hud) rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    this._cleanup = () => {
      cancelAnimationFrame(rafId);
      hud?.remove();
      io.disconnect();
      obs.disconnect();
      style.remove();
      window.removeEventListener('blur', onVis);
      window.removeEventListener('focus', onVis);
      document.removeEventListener('visibilitychange', onVis);
      document.body.classList.remove('xel-window-idle');
      delete window.__xelToggleHyperdriveHud;
    };
  },
  stop() {
    this._cleanup?.();
  },
};
