#!/usr/bin/env node
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GATED_CHANNEL_ID = process.env.XELPHRYN_CHANNEL_ID;
const keyPath = path.join(os.homedir(), '.config', 'xelphryn', 'gate.key');
const GATE_SECRET = process.env.XELPHRYN_GATE_SECRET || (fs.existsSync(keyPath) ? fs.readFileSync(keyPath, 'utf8').trim() : '');

if (!BOT_TOKEN || !GATED_CHANNEL_ID || !GATE_SECRET) {
  console.error('Usage: DISCORD_BOT_TOKEN=... XELPHRYN_CHANNEL_ID=... node bot/omnivareth-gatekeeper.cjs');
  process.exit(1);
}

const API = 'https://discord.com';
const HEADERS = {
  Authorization: 'Bot ' + BOT_TOKEN,
  'Content-Type': 'application/json',
  'User-Agent': 'OmnivarethGatekeeper (https://github.com, 0.2.0)',
};

function verifyProof(userId, channelId, fullContent) {
  const match = fullContent.match(/^(.*?)\s*\[XEL:(\d+):([a-f0-9]{24})\]$/s);
  if (!match) return false;
  const [, plainText, tsStr, sigHex] = match;
  const ts = Number(tsStr);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(ts) || Math.abs(now - ts) > 45) return false;

  const expected = crypto
    .createHmac('sha256', GATE_SECRET)
    .update(userId + ':' + channelId + ':' + tsStr + ':' + plainText)
    .digest('hex')
    .slice(0, 24);

  return crypto.timingSafeEqual(Buffer.from(sigHex, 'utf8'), Buffer.from(expected, 'utf8'));
}

async function deleteMessage(channelId, messageId) {
  await fetch(API + '/channels/' + channelId + '/messages/' + messageId, {
    method: 'DELETE',
    headers: HEADERS,
  });
}

async function sendTempWarning(channelId, userId) {
  const res = await fetch(API + '/channels/' + channelId + '/messages', {
    method: 'POST',
    headers: HEADERS,
    body: JSON.stringify({
      content: '<@' + userId + '> 🔒 **Xelphryn Client Required:** Only users actively running the Xelphryn client can message in this channel.',
    }),
  });
  if (res.ok) {
    const msg = await res.json();
    setTimeout(() => deleteMessage(channelId, msg.id).catch(() => {}), 5000);
  }
}

let seq = null;
let heartbeatTimer = null;

function connect() {
  const ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');

  ws.onmessage = async (event) => {
    const packet = JSON.parse(event.data);
    if (packet.s !== null) seq = packet.s;

    if (packet.op === 10) {
      const interval = packet.d.heartbeat_interval;
      clearInterval(heartbeatTimer);
      heartbeatTimer = setInterval(() => {
        ws.send(JSON.stringify({ op: 1, d: seq }));
      }, interval);

      ws.send(
        JSON.stringify({
          op: 2,
          d: {
            token: BOT_TOKEN,
            intents: (1 << 9) | (1 << 15), // GUILD_MESSAGES + MESSAGE_CONTENT
            properties: { os: 'linux', browser: 'omnivareth-gatekeeper', device: 'omnivareth-gatekeeper' },
          },
        })
      );
    } else if (packet.op === 0 && packet.t === 'READY') {
      console.log('[Omnivareth Gatekeeper] Online as', packet.d.user.username, '· Protecting channel', GATED_CHANNEL_ID);
    } else if (packet.op === 0 && packet.t === 'MESSAGE_CREATE') {
      const msg = packet.d;
      if (msg.author?.bot || msg.channel_id !== GATED_CHANNEL_ID) return;
      const valid = verifyProof(msg.author.id, msg.channel_id, msg.content || '');
      if (!valid) {
        console.log('[Gatekeeper] Blocked non-Xelphryn message from', msg.author.username);
        await deleteMessage(msg.channel_id, msg.id).catch(() => {});
        await sendTempWarning(msg.channel_id, msg.author.id).catch(() => {});
      }
    }
  };

  ws.onclose = () => {
    clearInterval(heartbeatTimer);
    console.log('[Omnivareth Gatekeeper] Disconnected, reconnecting in 3s...');
    setTimeout(connect, 3000);
  };
}

connect();
