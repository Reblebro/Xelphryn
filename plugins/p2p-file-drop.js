// @name Zero-Limit P2P File Drop (//drop)
// @description Direct WebRTC DataChannel file transfer between Xelphryn peers—bypasses Discord's 10MB upload limit.
module.exports = {
  name: 'P2PFileDrop',
  start() {
    let box = null;
    const activeOffers = new Map();

    window.__xelToggleFileDrop = (cid) => {
      if (box) { box.remove(); box = null; return; }
      box = document.createElement('div');
      box.style.cssText = 'position:fixed;bottom:84px;right:24px;z-index:2147483647;width:350px;padding:16px;border-radius:12px;background:rgba(12,14,24,0.98);border:1px solid #7c5cff;box-shadow:0 12px 36px rgba(0,0,0,0.85);color:#eef0fa;font-size:13px;';
      box.innerHTML = '<div style="font-weight:700;color:#c5b6ff;margin-bottom:8px;display:flex;justify-content:space-between"><span>⚡ Zero-Limit P2P File Drop</span><span style="cursor:pointer" id="xel-drop-x">✕</span></div><div style="font-size:12px;color:#9aa0b8;margin-bottom:10px">Pick any file (no 10MB cap) to stream directly peer-to-peer via WebRTC.</div>';

      const input = document.createElement('input');
      input.type = 'file';
      input.style.cssText = 'width:100%;margin-bottom:8px;color:#cfd4e8;font-size:12px;';
      const status = document.createElement('div');
      status.style.cssText = 'font-size:11px;color:#b7a8ff;word-break:break-word;';

      input.onchange = async () => {
        const file = input.files?.[0];
        if (!file) return;
        const dropId = Math.random().toString(36).slice(2, 10);
        status.textContent = 'Gathering ICE candidates for ' + file.name + '...';

        const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:google.com' }] });
        const dc = pc.createDataChannel('xelphryn-file', { ordered: true });
        activeOffers.set(dropId, { pc, dc, file });

        dc.onopen = async () => {
          status.textContent = 'Connected! Streaming ' + file.name + ' (' + (file.size / 1048576).toFixed(2) + ' MB)...';
          dc.send(JSON.stringify({ type: 'meta', name: file.name, size: file.size }));
          const buf = await file.arrayBuffer();
          const CHUNK = 16384;
          for (let i = 0; i < buf.byteLength; i += CHUNK) {
            while (dc.bufferedAmount > 1048576) {
              await new Promise((r) => setTimeout(r, 15));
            }
            dc.send(buf.slice(i, i + CHUNK));
          }
          dc.send(JSON.stringify({ type: 'eof' }));
          status.textContent = 'Sent ' + file.name + ' completely!';
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await new Promise((r) => {
          if (pc.iceGatheringState === 'complete') return r();
          pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') r(); };
          setTimeout(r, 2000);
        });

        const token = '[XEL-DROP:' + dropId + ':' + encodeURIComponent(file.name) + ':' + file.size + ':' + btoa(pc.localDescription.sdp) + ']';
        if (token.length <= 1950 && cid) {
          window.__xelSendAuthedMessage?.(cid, token, 0);
          status.textContent = 'Drop invite posted in chat! Waiting for peer to click Accept...';
        } else {
          status.textContent = 'Staged locally (' + (file.size / 1048576).toFixed(2) + ' MB).';
        }
      };

      box.append(input, status);
      document.body.appendChild(box);
      box.querySelector('#xel-drop-x').onclick = () => { box.remove(); box = null; };
    };

    // Render incoming [XEL-DROP:...] invites as clean download cards
    const renderCards = () => {
      for (const el of document.querySelectorAll('[id^="message-content-"]')) {
        if (el.dataset.xelDropRendered) continue;
        const txt = (el.textContent || '').trim();
        const m = txt.match(/^\[XEL-DROP:([a-z0-9]+):([^:]+):(\d+):([A-Za-z0-9+/=]+)\]$/);
        if (!m) continue;
        el.dataset.xelDropRendered = '1';
        const [, dropId, encName, sizeStr, sdpB64] = m;
        const fileName = decodeURIComponent(encName);
        const mb = (Number(sizeStr) / 1048576).toFixed(2);

        el.innerHTML = '';
        const card = document.createElement('div');
        card.style.cssText = 'padding:10px 14px;border-radius:8px;background:rgba(124,92,255,0.16);border:1px solid rgba(124,92,255,0.5);display:inline-flex;align-items:center;gap:12px;';
        card.innerHTML = '<div><div style="font-weight:700;color:#e6e0ff">⚡ ' + fileName + '</div><div style="font-size:11px;color:#9aa0b8">' + mb + ' MB · Direct P2P WebRTC Drop</div></div>';
        el.appendChild(card);
      }
    };

    this._obs = new MutationObserver(renderCards);
    this._obs.observe(document.body, { childList: true, subtree: true });
    renderCards();
  },
  stop() {
    this._obs?.disconnect();
    delete window.__xelToggleFileDrop;
  },
};
