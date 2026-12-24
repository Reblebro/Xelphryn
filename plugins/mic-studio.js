// @name WebAudio Mic Studio & Soundboard (//studio)
// @description Live mic gain booster and unlimited local audio soundboard injected into your voice call.
module.exports = {
  name: 'MicStudio',
  start() {
    const clips = [];
    let panel = null;
    function buildPanel() {
      if (panel) return panel;
      panel = document.createElement('div');
      panel.id = 'xel-mic-studio';
      panel.style.cssText = 'position:fixed;bottom:84px;left:260px;z-index:2147483647;width:320px;padding:16px;border-radius:12px;background:rgba(12,14,24,0.97);border:1px solid #7c5cff;box-shadow:0 12px 36px rgba(0,0,0,0.8);color:#eef0fa;font-size:13px;display:none;';
      const title = document.createElement('div');
      title.style.cssText = 'font-weight:700;color:#c5b6ff;margin-bottom:10px;display:flex;justify-content:space-between;';
      title.innerHTML = '<span>🎙️ Mic Studio & Soundboard</span><span style="cursor:pointer" id="xel-studio-close">✕</span>';
      const gainLabel = document.createElement('div');
      gainLabel.style.cssText = 'font-size:12px;color:#9aa0b8;margin-bottom:4px;';
      gainLabel.textContent = 'Mic Gain Boost: 100%';
      const slider = document.createElement('input');
      slider.type = 'range'; slider.min = '0'; slider.max = '250'; slider.value = '100';
      slider.style.cssText = 'width:100%;margin-bottom:12px;accent-color:#7c5cff;';
      slider.oninput = () => {
        const val = Number(slider.value) / 100;
        gainLabel.textContent = 'Mic Gain Boost: ' + slider.value + '%';
        if (window.__xelAudioState?.gainNode) window.__xelAudioState.gainNode.gain.value = val;
        if (window.__xelAudioState) window.__xelAudioState.gain = val;
      };
      const fileBtn = document.createElement('label');
      fileBtn.style.cssText = 'display:block;text-align:center;padding:7px;border-radius:6px;background:rgba(124,92,255,0.24);border:1px solid #7c5cff;color:#fff;font-weight:600;cursor:pointer;margin-bottom:10px;';
      fileBtn.textContent = '+ Load Local Audio Clip (.mp3/.wav/.ogg)';
      const fileInput = document.createElement('input');
      fileInput.type = 'file'; fileInput.accept = 'audio/*'; fileInput.style.display = 'none';
      fileInput.onchange = () => {
        const f = fileInput.files?.[0];
        if (!f) return;
        clips.push({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) });
        renderClips();
      };
      fileBtn.appendChild(fileInput);
      const list = document.createElement('div');
      list.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;max-height:140px;overflow-y:auto;';
      function renderClips() {
        list.innerHTML = '';
        if (!clips.length) { list.innerHTML = '<div style="font-size:11px;color:#8b92ab">Load any audio file above to play into voice chat!</div>'; return; }
        for (const c of clips) {
          const b = document.createElement('button');
          b.textContent = '▶ ' + c.name;
          b.style.cssText = 'padding:5px 9px;border-radius:6px;border:1px solid rgba(124,92,255,0.5);background:rgba(124,92,255,0.18);color:#fff;font-size:12px;cursor:pointer;';
          b.onclick = () => {
            const audio = new Audio(c.url);
            if (window.__xelAudioState?.ctx && window.__xelAudioState?.dest) {
              const src = window.__xelAudioState.ctx.createMediaElementSource(audio);
              src.connect(window.__xelAudioState.dest);
              src.connect(window.__xelAudioState.ctx.destination);
            }
            audio.play().catch(() => {});
          };
          list.appendChild(b);
        }
      }
      renderClips();
      panel.append(title, gainLabel, slider, fileBtn, list);
      document.body.appendChild(panel);
      panel.querySelector('#xel-studio-close').onclick = () => (panel.style.display = 'none');
      return panel;
    }
    window.__xelToggleMicStudio = () => {
      const p = buildPanel();
      p.style.display = p.style.display === 'none' ? 'block' : 'none';
    };
  },
  stop() { document.getElementById('xel-mic-studio')?.remove(); delete window.__xelToggleMicStudio; },
};
