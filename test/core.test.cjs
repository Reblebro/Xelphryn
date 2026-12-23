'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { detect } = require('../src/detector.cjs');
const { patch, unpatch } = require('../src/patcher.cjs');
const { isAuthorizedFrame, attachSessionPreload } = require('../src/bootstrap.cjs');

function fixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'xel-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function archive(root, ...parts) {
  const dir = path.join(root, ...parts, 'resources');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'app.asar'), 'mock archive');
  fs.mkdirSync(path.join(dir, 'app.asar.unpacked'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'app.asar.unpacked', 'native.node'), 'mock native');
  return dir;
}

test('Windows selects numeric newest and channels', (t) => {
  const root = fixture(t);
  archive(root, 'Discord', 'app-1.9');
  const latest = archive(root, 'Discord', 'app-1.10');
  archive(root, 'DiscordPTB', 'app-2.0');
  archive(root, 'DiscordCanary', 'app-3.0');
  const found = detect({ platform: 'win32', local: root });
  assert.equal(found.length, 3);
  assert.equal(found[0].resources, latest);
});

test('Linux config, system and Flatpak', (t) => {
  const root = fixture(t);
  archive(root, '.config', 'discord');
  archive(root, 'system', 'discordptb');
  archive(root, '.var/app/com.discordapp.DiscordCanary');
  assert.equal(
    detect({
      platform: 'linux',
      home: root,
      system: path.join(root, 'system'),
      opt: root,
      snap: root,
    }).length,
    3
  );
});

test('relocation and redirect round trip preserves unpacked resources', (t) => {
  const dir = archive(fixture(t));
  const digest = patch(dir);
  assert.equal(fs.existsSync(path.join(dir, 'app.asar')), false);
  assert.equal(fs.existsSync(path.join(dir, 'app.asar.unpacked')), false);
  assert.equal(
    fs.readFileSync(path.join(dir, 'xelphryn-original', 'app.asar'), 'utf8'),
    'mock archive'
  );
  assert.equal(
    fs.readFileSync(path.join(dir, 'xelphryn-original', 'app.asar.unpacked', 'native.node'), 'utf8'),
    'mock native'
  );
  assert.equal(unpatch(dir), digest);
  assert.equal(fs.existsSync(path.join(dir, 'app')), false);
  assert.equal(fs.existsSync(path.join(dir, 'xelphryn-original')), false);
  assert.equal(fs.readFileSync(path.join(dir, 'app.asar'), 'utf8'), 'mock archive');
  assert.equal(fs.readFileSync(path.join(dir, 'app.asar.unpacked', 'native.node'), 'utf8'), 'mock native');
});

test('tampered backup refuses removal', (t) => {
  const dir = archive(fixture(t));
  patch(dir);
  fs.writeFileSync(path.join(dir, 'xelphryn-original', 'app.asar'), 'bad');
  assert.throws(() => unpatch(dir), /Integrity/);
  assert.ok(fs.existsSync(path.join(dir, 'app')));
});

test('foreign app preserved', (t) => {
  const dir = archive(fixture(t));
  fs.mkdirSync(path.join(dir, 'app'));
  assert.throws(() => patch(dir), /Existing/);
  assert.equal(fs.existsSync(path.join(dir, 'xelphryn-original')), false);
});

test('frame validation and session preload registration', () => {
  const mainFrame = { url: 'https://discord.com' };
  const subFrame = { url: 'https://discord.com' };
  const evilFrame = { url: 'https://example.com' };

  assert.equal(isAuthorizedFrame({ senderFrame: mainFrame, sender: { mainFrame } }), true);
  assert.equal(isAuthorizedFrame({ senderFrame: subFrame, sender: { mainFrame } }), false);
  assert.equal(isAuthorizedFrame({ senderFrame: evilFrame, sender: { mainFrame: evilFrame } }), false);

  const registered = [];
  const ses = { registerPreloadScript: (opts) => registered.push(opts) };
  attachSessionPreload(ses, '/tmp/preload.cjs');
  attachSessionPreload(ses, '/tmp/preload.cjs');
  assert.equal(registered.length, 1);
  assert.equal(registered[0].id, 'xelphryn-preload');
});
