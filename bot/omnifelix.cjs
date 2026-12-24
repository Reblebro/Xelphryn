#!/usr/bin/env node
'use strict';
const crypto = require('node:crypto');
const tls = require('node:tls');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const CONFIG_DIR = path.join(os.homedir(), '.config', 'xelphryn');
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN;
const GATED_CHANNEL_ID = process.env.XELPHRYN_CHANNEL_ID || '';
const GUILD_ID = process.env.DISCORD_GUILD_ID || '';
const KEY_PATH = path.join(CONFIG_DIR, 'gate.key');
const DB_PATH = path.join(CONFIG_DIR, 'omnifelix-db.json');

const GATE_SECRET =
  process.env.XELPHRYN_GATE_SECRET ||
  (fs.existsSync(KEY_PATH) ? fs.readFileSync(KEY_PATH, 'utf8').trim() : '');

if (!BOT_TOKEN) {
  console.error('Missing DISCORD_BOT_TOKEN. Set it in ~/.config/xelphryn/bot.env');
  process.exit(1);
}

fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });

const API = 'https://discord.com';
const HEADERS = {
  Authorization: 'Bot ' + BOT_TOKEN,
  'Content-Type': 'application/json',
  'User-Agent': 'OmniFelix (https://github.com, 1.0.0)',
};

// --- Atomic JSON Database ---
let db = { users: {} };
if (fs.existsSync(DB_PATH)) {
  try {
    db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    if (!db.users) db.users = {};
  } catch (e) {
    console.error('[Felix] Failed to parse DB, starting fresh:', e.message);
  }
}

function saveDb() {
  const tmp = DB_PATH + '.' + crypto.randomUUID() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(tmp, DB_PATH);
}

function getUser(id, username = 'Traveler') {
  if (!db.users[id]) {
    db.users[id] = {
      id,
      username,
      shards: 100,
      xp: 0,
      level: 1,
      streak: 0,
      lastDaily: 0,
      lastWork: 0,
      lastXp: 0,
      items: {},
    };
  } else if (username && username !== 'Traveler') {
    db.users[id].username = username;
  }
  return db.users[id];
}

// --- Shop Catalog & Jobs ---
const SHOP_ITEMS = {
  compass: { id: 'compass', name: 'Aether Compass', price: 250, desc: 'Guides travelers across the weightless medium.' },
  charm: { id: 'charm', name: 'Astral Luck Charm', price: 600, desc: 'Boosts /work Aether Shard payouts by +25%.' },
  core: { id: 'core', name: 'Voramnia Core', price: 1200, desc: 'A dense crystal forged in the foundation realm.' },
  neural: { id: 'neural', name: 'Naroth Neural Shard', price: 2500, desc: 'Hums with quiet machine intelligence.' },
  sigil: { id: 'sigil', name: 'Xelphryn Sigil', price: 5000, desc: 'Mark of the unseen current. Unseen. Unbound.' },
};

const JOBS = [
  { role: 'Aether Navigator', min: 45, max: 95, line: 'charted a clean jump lane through the Aether' },
  { role: 'Voramnia Architect', min: 55, max: 110, line: 'reinforced a foundational pillar in Voramnia' },
  { role: 'Naroth Analyst', min: 50, max: 105, line: 'debugged a recursive model loop for Naroth' },
  { role: 'Xelphryn Weaver', min: 60, max: 120, line: 'patched a locked interface from within' },
  { role: 'Omnivareth Chronicler', min: 40, max: 85, line: 'recorded new realm lore into the archives' },
];

// --- Slash Commands Definition ---
const SLASH_COMMANDS = [
  {
    name: 'felix',
    description: 'Meet Felix (OmniFelix) and see all available commands',
  },
  {
    name: 'balance',
    description: 'Check your Aether Shards, level, and streak',
    options: [{ name: 'user', description: 'Member to inspect', type: 6, required: false }],
  },
  {
    name: 'daily',
    description: 'Claim your daily Aether Shards and build your streak',
  },
  {
    name: 'work',
    description: 'Work a shift in the Omnivareth ecosystem to earn Aether Shards',
  },
  {
    name: 'pay',
    description: 'Transfer Aether Shards to another member',
    options: [
      { name: 'user', description: 'Recipient', type: 6, required: true },
      { name: 'amount', description: 'Amount of Aether Shards', type: 4, required: true, min_value: 1 },
    ],
  },
  {
    name: 'coinflip',
    description: 'Bet Aether Shards on a coin flip',
    options: [
      {
        name: 'side',
        description: 'Heads or Tails',
        type: 3,
        required: true,
        choices: [
          { name: 'Heads', value: 'heads' },
          { name: 'Tails', value: 'tails' },
        ],
      },
      { name: 'bet', description: 'Amount to wager', type: 4, required: true, min_value: 1 },
    ],
  },
  {
    name: 'slots',
    description: 'Spin the Astral Slots for up to 10x Aether Shards',
    options: [{ name: 'bet', description: 'Amount to wager', type: 4, required: true, min_value: 1 }],
  },
  {
    name: 'shop',
    description: 'Browse items available in the Omnivareth Exchange',
  },
  {
    name: 'buy',
    description: 'Purchase an item from the Omnivareth Exchange',
    options: [
      {
        name: 'item',
        description: 'Item to buy',
        type: 3,
        required: true,
        choices: Object.values(SHOP_ITEMS).map((i) => ({ name: `${i.name} (${i.price} Shards)`, value: i.id })),
      },
    ],
  },
  {
    name: 'inventory',
    description: 'View your collected Omnivareth artifacts',
    options: [{ name: 'user', description: 'Member to inspect', type: 6, required: false }],
  },
  {
    name: 'leaderboard',
    description: 'View the top Aether Shard holders in Omnivareth',
  },
  {
    name: 'userinfo',
    description: 'Decode Snowflake creation date and server stats for a member',
    options: [{ name: 'user', description: 'Member to inspect', type: 6, required: false }],
  },
  {
    name: 'roll',
    description: 'Roll a polyhedral die',
    options: [{ name: 'sides', description: 'Number of sides (default 20)', type: 4, required: false, min_value: 2, max_value: 10000 }],
  },
  {
    name: 'purge',
    description: 'Delete recent messages in this channel (requires Manage Messages)',
    options: [{ name: 'count', description: 'Number of messages (1-50)', type: 4, required: true, min_value: 1, max_value: 50 }],
  },
];

// --- Xelphryn Channel Gate ---
function verifyProof(userId, channelId, fullContent) {
  if (!GATE_SECRET) return true;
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

function discordApi(method, endpoint, body) {
  return new Promise((resolve, reject) => {
    const payload = body ? JSON.stringify(body) : null;
    const req = https.request(
      {
        hostname: 'discord.com',
        port: 443,
        path: '/api/v10' + endpoint,
        method,
        headers: {
          ...HEADERS,
          Accept: 'application/json',
          ...(payload ? { 'Content-Length': Buffer.byteLength(payload) } : {}),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            if (res.statusCode === 204 || !data) return resolve(null);
            try { resolve(JSON.parse(data)); } catch { resolve(null); }
          } else {
            reject(new Error(`HTTP ${res.statusCode} on ${method} ${endpoint}: ${data.slice(0, 200)}`));
          }
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function embed(title, description, fields = [], color = 0x7c5cff) {
  return {
    embeds: [
      {
        title,
        description,
        color,
        fields,
        footer: { text: 'Felix · OmniFelix System' },
        timestamp: new Date().toISOString(),
      },
    ],
  };
}

function getOpt(interaction, name) {
  return interaction.data?.options?.find((o) => o.name === name)?.value;
}

async function handleInteraction(interaction, fallbackChannelId = null) {
  if (interaction.type !== 2) return; // APPLICATION_COMMAND
  const cmd = interaction.data.name;
  const actorRaw = interaction.member?.user || interaction.user;
  const actor = getUser(actorRaw.id, actorRaw.global_name || actorRaw.username);
  const resolvedUsers = interaction.data?.resolved?.users || {};

  let replyPayload;

  if (cmd === 'felix') {
    replyPayload = embed(
      'Hey, I’m Felix!',
      'Official community & utility bot for **Omnivareth** (`OmniFelix`).',
      [
        { name: 'Economy & Jobs', value: '`/balance` `/daily` `/work` `/pay` `/leaderboard`', inline: false },
        { name: 'Mini-Games & Shop', value: '`/coinflip` `/slots` `/roll` `/shop` `/buy` `/inventory`', inline: false },
        { name: 'Utility & Gatekeeper', value: '`/userinfo` `/purge` + Live Xelphryn Channel Gate', inline: false },
      ]
    );
  } else if (cmd === 'balance') {
    const targetId = getOpt(interaction, 'user') || actor.id;
    const targetInfo = resolvedUsers[targetId];
    const target = getUser(targetId, targetInfo?.global_name || targetInfo?.username || actor.username);
    replyPayload = embed(`${target.username}'s Vault`, null, [
      { name: 'Aether Shards', value: `💎 **${target.shards.toLocaleString()}**`, inline: true },
      { name: 'Level / XP', value: `⚡ Level **${target.level}** (${target.xp} XP)`, inline: true },
      { name: 'Daily Streak', value: `🔥 **${target.streak}** day(s)`, inline: true },
    ]);
  } else if (cmd === 'daily') {
    const now = Date.now();
    const cooldown = 24 * 60 * 60 * 1000;
    if (now - actor.lastDaily < cooldown) {
      const remHrs = Math.ceil((cooldown - (now - actor.lastDaily)) / (60 * 60 * 1000));
      replyPayload = embed('Daily Cooldown', `Come back in **~${remHrs} hour(s)** to claim your next daily reward.`, [], 0xff5555);
    } else {
      actor.streak = now - actor.lastDaily < cooldown * 2 ? actor.streak + 1 : 1;
      actor.lastDaily = now;
      const bonus = Math.min(actor.streak * 25, 250);
      const total = 150 + bonus;
      actor.shards += total;
      saveDb();
      replyPayload = embed(
        'Daily Shards Claimed!',
        `You received **${total} Aether Shards** (Base 150 + **${bonus}** streak bonus).\nCurrent balance: **${actor.shards.toLocaleString()} Shards** · Streak: **${actor.streak}d** 🔥`
      );
    }
  } else if (cmd === 'work') {
    const now = Date.now();
    const cooldown = 15 * 60 * 1000; // 15 min cooldown
    if (now - actor.lastWork < cooldown) {
      const remMin = Math.ceil((cooldown - (now - actor.lastWork)) / 60000);
      replyPayload = embed('Taking a Breather', `You can work another shift in **${remMin} minute(s)**.`, [], 0xffaa00);
    } else {
      actor.lastWork = now;
      const job = JOBS[Math.floor(Math.random() * JOBS.length)];
      let earned = Math.floor(Math.random() * (job.max - job.min + 1)) + job.min;
      const hasCharm = (actor.items?.charm || 0) > 0;
      if (hasCharm) earned = Math.floor(earned * 1.25);
      actor.shards += earned;
      actor.xp += 20;
      saveDb();
      replyPayload = embed(
        `Shift Complete · ${job.role}`,
        `You ${job.line} and earned **${earned} Aether Shards**${hasCharm ? ' *(+25% Astral Luck Charm)*' : ''}!\nBalance: **${actor.shards.toLocaleString()} Shards**`
      );
    }
  } else if (cmd === 'pay') {
    const targetId = getOpt(interaction, 'user');
    const amount = getOpt(interaction, 'amount');
    if (targetId === actor.id) {
      replyPayload = embed('Transfer Failed', 'You cannot send Aether Shards to yourself.', [], 0xff5555);
    } else if (actor.shards < amount) {
      replyPayload = embed('Insufficient Shards', `You only have **${actor.shards.toLocaleString()} Aether Shards**.`, [], 0xff5555);
    } else {
      const targetInfo = resolvedUsers[targetId];
      const recipient = getUser(targetId, targetInfo?.global_name || targetInfo?.username || 'Member');
      actor.shards -= amount;
      recipient.shards += amount;
      saveDb();
      replyPayload = embed(
        'Transfer Complete',
        `**${actor.username}** sent **${amount.toLocaleString()} Aether Shards** to **${recipient.username}**!`
      );
    }
  } else if (cmd === 'coinflip') {
    const side = getOpt(interaction, 'side');
    const bet = getOpt(interaction, 'bet');
    if (actor.shards < bet) {
      replyPayload = embed('Insufficient Shards', `You only have **${actor.shards.toLocaleString()} Aether Shards**.`, [], 0xff5555);
    } else {
      const flip = Math.random() < 0.5 ? 'heads' : 'tails';
      const won = flip === side;
      actor.shards += won ? bet : -bet;
      saveDb();
      replyPayload = embed(
        won ? 'Coinflip Won!' : 'Coinflip Lost',
        `The coin landed on **${flip.toUpperCase()}**.\nYou ${won ? 'won' : 'lost'} **${bet.toLocaleString()} Aether Shards**.\nNew balance: **${actor.shards.toLocaleString()} Shards**`,
        [],
        won ? 0x50fa7b : 0xff5555
      );
    }
  } else if (cmd === 'slots') {
    const bet = getOpt(interaction, 'bet');
    if (actor.shards < bet) {
      replyPayload = embed('Insufficient Shards', `You only have **${actor.shards.toLocaleString()} Aether Shards**.`, [], 0xff5555);
    } else {
      const symbols = ['✦', '⚡', '🌌', '💎', '🔥'];
      const r = [0, 1, 2].map(() => symbols[Math.floor(Math.random() * symbols.length)]);
      let mult = 0;
      if (r[0] === r[1] && r[1] === r[2]) mult = r[0] === '💎' ? 10 : 5;
      else if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) mult = 2;

      const delta = mult > 0 ? bet * (mult - 1) : -bet;
      actor.shards += delta;
      saveDb();
      replyPayload = embed(
        'Astral Slots',
        `**[ ${r.join('  |  ')} ]**\n\n` +
          (mult > 0
            ? `🎉 **${mult}x Win!** You gained **${delta.toLocaleString()} Aether Shards**!`
            : `No match—you lost **${bet.toLocaleString()} Aether Shards**.`) +
          `\nBalance: **${actor.shards.toLocaleString()} Shards**`,
        [],
        mult > 0 ? 0x50fa7b : 0xff5555
      );
    }
  } else if (cmd === 'shop') {
    const fields = Object.values(SHOP_ITEMS).map((i) => ({
      name: `${i.name} — 💎 ${i.price.toLocaleString()} Shards`,
      value: `${i.desc} (\`/buy item:${i.id}\`)`,
      inline: false,
    }));
    replyPayload = embed('Omnivareth Exchange', 'Spend your earned Aether Shards on permanent relics:', fields);
  } else if (cmd === 'buy') {
    const itemId = getOpt(interaction, 'item');
    const item = SHOP_ITEMS[itemId];
    if (!item) {
      replyPayload = embed('Unknown Item', 'That relic is not in the shop.', [], 0xff5555);
    } else if (actor.shards < item.price) {
      replyPayload = embed('Insufficient Shards', `You need **${item.price.toLocaleString()} Shards** for **${item.name}**.`, [], 0xff5555);
    } else {
      actor.shards -= item.price;
      actor.items[item.id] = (actor.items[item.id] || 0) + 1;
      saveDb();
      replyPayload = embed(
        'Relic Acquired!',
        `You purchased **${item.name}** for **${item.price.toLocaleString()} Aether Shards**!\nRemaining balance: **${actor.shards.toLocaleString()} Shards**`
      );
    }
  } else if (cmd === 'inventory') {
    const targetId = getOpt(interaction, 'user') || actor.id;
    const targetInfo = resolvedUsers[targetId];
    const target = getUser(targetId, targetInfo?.global_name || targetInfo?.username || actor.username);
    const owned = Object.entries(target.items || {}).filter(([, qty]) => qty > 0);
    const desc = owned.length
      ? owned.map(([id, qty]) => `• **${SHOP_ITEMS[id]?.name || id}** ×${qty}`).join('\n')
      : 'No relics collected yet. Check `/shop`!';
    replyPayload = embed(`${target.username}'s Relics`, desc);
  } else if (cmd === 'leaderboard') {
    const top = Object.values(db.users)
      .sort((a, b) => b.shards - a.shards)
      .slice(0, 10);
    const desc = top.length
      ? top.map((u, i) => `**#${i + 1}** · **${u.username}** — 💎 ${u.shards.toLocaleString()} Shards (Lvl ${u.level})`).join('\n')
      : 'No members ranked yet.';
    replyPayload = embed('Omnivareth Leaderboard', desc);
  } else if (cmd === 'userinfo') {
    const targetId = getOpt(interaction, 'user') || actor.id;
    const u = resolvedUsers[targetId] || actorRaw;
    const createdMs = Number((BigInt(targetId) >> 22n) + 1420070400000n);
    const createdUnix = Math.floor(createdMs / 1000);
    replyPayload = embed(`User Intel · ${u.global_name || u.username}`, null, [
      { name: 'Snowflake ID', value: `\`${targetId}\``, inline: true },
      { name: 'Account Created', value: `<t:${createdUnix}:F> (<t:${createdUnix}:R>)`, inline: false },
    ]);
  } else if (cmd === 'roll') {
    const sides = getOpt(interaction, 'sides') || 20;
    const result = Math.floor(Math.random() * sides) + 1;
    replyPayload = embed('Dice Roll', `🎲 Rolled a **d${sides}** and got **${result}**!`);
  } else if (cmd === 'purge') {
    const perms = BigInt(interaction.member?.permissions || '0');
    const MANAGE_MESSAGES = 1n << 13n;
    const ADMINISTRATOR = 1n << 3n;
    if ((perms & MANAGE_MESSAGES) === 0n && (perms & ADMINISTRATOR) === 0n) {
      replyPayload = embed('Permission Denied', 'You need the **Manage Messages** permission to purge messages.', [], 0xff5555);
    } else {
      const count = getOpt(interaction, 'count');
      const msgs = await discordApi('GET', `/channels/${interaction.channel_id}/messages?limit=${count}`);
      const ids = (msgs || []).map((m) => m.id);
      if (ids.length >= 2) {
        await discordApi('POST', `/channels/${interaction.channel_id}/messages/bulk-delete`, { messages: ids });
      } else if (ids.length === 1) {
        await discordApi('DELETE', `/channels/${interaction.channel_id}/messages/${ids[0]}`);
      }
      replyPayload = embed('Channel Purged', `🧹 Cleared **${ids.length}** message(s).`);
    }
  }

  if (fallbackChannelId) {
    await discordApi('POST', `/channels/${fallbackChannelId}/messages`, replyPayload);
  } else {
    await discordApi('POST', `/interactions/${interaction.id}/${interaction.token}/callback`, {
      type: 4,
      data: replyPayload,
    });
  }
}

// --- Zero-Dependency RFC 6455 TLS WebSocket Client ---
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
            intents: (1 << 9) | (1 << 15), // GUILD_MESSAGES + MESSAGE_CONTENT
            presence: {
              activities: [{ name: 'Omnivareth · /felix', type: 3 }],
              status: 'online',
            },
            properties: { os: 'linux', browser: 'omnifelix', device: 'omnifelix' },
          },
        })
      );
    } else if (packet.op === 0 && packet.t === 'READY') {
      const appId = packet.d.application.id;
      console.log('[Felix] Online as', packet.d.user.username, '(App ID:', appId + ')');
      const endpoint = GUILD_ID
        ? `/applications/${appId}/guilds/${GUILD_ID}/commands`
        : `/applications/${appId}/commands`;
      await discordApi('PUT', endpoint, SLASH_COMMANDS);
      console.log('[Felix] Registered', SLASH_COMMANDS.length, 'slash commands.');
      if (GATED_CHANNEL_ID) {
        console.log('[Felix] Xelphryn Channel Gate active on channel:', GATED_CHANNEL_ID);
      }
    } else if (packet.op === 0 && packet.t === 'INTERACTION_CREATE') {
      await handleInteraction(packet.d);
    } else if (packet.op === 0 && packet.t === 'MESSAGE_CREATE') {
      const msg = packet.d;
      if (msg.author?.bot) return;

      // 1. Enforce Xelphryn Channel Gate if configured
      if (GATED_CHANNEL_ID && msg.channel_id === GATED_CHANNEL_ID) {
        const valid = verifyProof(msg.author.id, msg.channel_id, msg.content || '');
        if (!valid) {
          console.log('[Felix Gate] Blocked message from', msg.author.username, 'uid=' + msg.author.id, 'content=' + JSON.stringify(msg.content));
          await discordApi('DELETE', `/channels/${msg.channel_id}/messages/${msg.id}`).catch(() => {});
          const warn = await discordApi('POST', `/channels/${msg.channel_id}/messages`, {
            content: `<@${msg.author.id}> 🔒 **Xelphryn Client Required:** Only active Xelphryn clients can post in this channel.`,
          }).catch(() => null);
          if (warn?.id) {
            setTimeout(() => {
              discordApi('DELETE', `/channels/${msg.channel_id}/messages/${warn.id}`).catch(() => {});
            }, 5000);
          }
          return;
        }
      }


      // 1b. Support !prefix commands in normal channels alongside /slash commands
      const contentTrim = (msg.content || '').trim();
      if (contentTrim.startsWith('!')) {
        const parts = contentTrim.slice(1).split(/\s+/);
        const pCmd = parts[0].toLowerCase();
        const supported = ['felix', 'balance', 'daily', 'work', 'coinflip', 'slots', 'shop', 'buy', 'inventory', 'leaderboard', 'roll'];
        if (supported.includes(pCmd)) {
          const fakeOpts = [];
          if (pCmd === 'coinflip' && parts[1] && parts[2]) {
            fakeOpts.push({ name: 'side', value: parts[1].toLowerCase() });
            fakeOpts.push({ name: 'bet', value: Math.max(1, parseInt(parts[2], 10) || 10) });
          } else if (pCmd === 'slots' && parts[1]) {
            fakeOpts.push({ name: 'bet', value: Math.max(1, parseInt(parts[1], 10) || 10) });
          } else if (pCmd === 'buy' && parts[1]) {
            fakeOpts.push({ name: 'item', value: parts[1].toLowerCase() });
          } else if (pCmd === 'roll' && parts[1]) {
            fakeOpts.push({ name: 'sides', value: Math.max(2, parseInt(parts[1], 10) || 20) });
          }
          const fakeInteraction = {
            type: 2,
            id: null,
            token: null,
            channel_id: msg.channel_id,
            user: msg.author,
            data: { name: pCmd, options: fakeOpts },
          };
          await handleInteraction(fakeInteraction, msg.channel_id);
          return;
        }
      }

      // 2. Passive Chat XP & Leveling
      const u = getUser(msg.author.id, msg.author.global_name || msg.author.username);
      const now = Date.now();
      if (now - u.lastXp >= 45000) {
        u.lastXp = now;
        u.xp += Math.floor(Math.random() * 11) + 10;
        const needed = u.level * 120;
        if (u.xp >= needed) {
          u.xp -= needed;
          u.level += 1;
          const reward = u.level * 50;
          u.shards += reward;
          await discordApi('POST', `/channels/${msg.channel_id}/messages`, {
            content: `⚡ **${u.username}** leveled up to **Level ${u.level}** and earned **${reward} Aether Shards**!`,
          }).catch(() => {});
        }
        saveDb();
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
        console.error('[Felix] Gateway handshake failed:', head.split('\r\n')[0]);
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

  socket.on('error', (err) => console.error('[Felix] Socket error:', err.message));
  socket.on('close', () => {
    clearInterval(heartbeatTimer);
    console.log('[Felix] Disconnected, reconnecting in 3s...');
    setTimeout(connect, 3000);
  });
}

connect();
