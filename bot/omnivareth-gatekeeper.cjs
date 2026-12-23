#!/usr/bin/env node
'use strict';
const crypto = require('node:crypto');
const tls = require('node:tls');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GATED_CHANNEL_ID = process.env.XELPHRYN_CHANNEL_ID;
const keyPath = path.join(os.homedir(), '.config', 'xelphryn', 'gate.key');
const GATE_SECRET =
  process.env.XELPHRYN_GATE_SECRET ||
  (fs.existsSync(keyPath) ? fs.readFileSync(keyPath, 'utf8').trim() : '');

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
      content:
        '<@' +
        userId +
        '> 🔒 **Xelphryn Client Required:** Only users actively running the Xelphryn client can message in this channel.',
    }),
  });
  if (res.ok) {
    const msg = await res.json();
    setTimeout(() => deleteMessage(channelId, msg.id).catch(() => {}), 5000);
  }
}

function sendWsFrame(socket, text) {
  const payload = Buffer.from(text, 'utf8');
  const mask = crypto.randomBytes(4);
  let header;
  if (payload.length < 126) {
    header = Buffer.from([0x81, 0x80 | payload.length]);
  } else if (payload.length < 65536) {
    header = Buffer.alloc(4);
    header[0] = 0x81;
    header[1] = 0x80 | 126;
    header.writeUInt16BE(payload.length, 2);
  } else {
    header = Buffer.alloc(10);
    header[0] = 0x81;
    header[1] = 0x80 | 127;
    header.writeBigUInt64BE(BigInt(payload.length), 2);
  }
  const masked = Buffer.alloc(payload.length);
  for (let i = 0; i < payload.length; i++) masked[i] = payload[i] ^ mask[i & 3];
  socket.write(Buffer.concat([header, mask, masked]));
}

let seq = null;
let heartbeatTimer = null;

function connect() {
  const key = crypto.randomBytes(16).toString('base64');
  let upgraded = false;
  let buf = Buffer.alloc(0);

  const socket = tls.connect({ host: 'gateway.discord.gg', port: 443, servername: 'gateway.discord.gg' }, () => {
    socket.write(
      'GET /?v=10&encoding=json HTTP/1.1\r\n' +
        'Host: gateway.discord.gg\r\n' +
        'Upgrade: websocket\r\n' +
        'Connection: Upgrade\r\n' +
        'Sec-WebSocket-Key: ' + key + '\r\n' +
        'Sec-WebSocket-Version: 13\r\n\r\n'
    );
  });

  async function handlePacket(raw) {
    const packet = JSON.parse(raw);
    if (packet.s !== null) seq = packet.s;

    if (packet.op === 10) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = setInterval(() => {
        sendWsFrame(socket, JSON.stringify({ op: 1, d: seq }));
      }, packet.d.heartbeat_interval);

      sendWsFrame(
        socket,
        JSON.stringify({
          op: 2,
          d: {
            token: BOT_TOKEN,
            intents: (1 << 9) | (1 << 15),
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
  }

  socket.on('data', (chunk) => {
    buf = Buffer.concat([buf, chunk]);
    if (!upgraded) {
      const idx = buf.indexOf('\r\n\r\n');
      if (idx === -1) return;
      const head = buf.slice(0, idx).toString('utf8');
      if (!head.startsWith('HTTP/1.1 101')) {
        console.error('[Omnivareth Gatekeeper] Handshake failed:', head.split('\r\n')[0]);
        socket.destroy();
        return;
      }
      upgraded = true;
      buf = buf.slice(idx + 4);
    }

    while (buf.length >= 2) {
      const opcode = buf[0] & 0x0f;
      let len = buf[1] & 0x7f;
      let offset = 2;
      if (len === 126) {
        if (buf.length < 4) break;
        len = buf.readUInt16BE(2);
        offset = 4;
      } else if (len === 127) {
        if (buf.length < 10) break;
        len = Number(buf.readBigUInt64BE(2));
        offset = 10;
      }
      if (buf.length < offset + len) break;
      const payload = buf.slice(offset, offset + len);
      buf = buf.slice(offset + len);

      if (opcode === 1) handlePacket(payload.toString('utf8')).catch(console.error);
      else if (opcode === 8) socket.destroy();
      else if (opcode === 9) socket.write(Buffer.from([0x8a, 0x80, 0, 0, 0, 0]));
    }
  });

  socket.on('error', (err) => console.error('[Omnivareth Gatekeeper] Socket error:', err.message));
  socket.on('close', () => {
    clearInterval(heartbeatTimer);
    console.log('[Omnivareth Gatekeeper] Disconnected, reconnecting in 3s...');
    setTimeout(connect, 3000);
  });
}

connect();
