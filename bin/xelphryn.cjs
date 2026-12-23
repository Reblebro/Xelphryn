#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { detect } = require('../src/detector.cjs');
const { patch, unpatch } = require('../src/patcher.cjs');

const config = path.join(
  process.platform === 'win32'
    ? process.env.APPDATA || os.homedir()
    : path.join(os.homedir(), '.config'),
  'xelphryn'
);

function init() {
  for (const name of ['themes', 'plugins']) {
    fs.mkdirSync(path.join(config, name), { recursive: true, mode: 0o700 });
  }
  try {
    fs.writeFileSync(path.join(config, 'settings.json'), '{}\n', { flag: 'wx', mode: 0o600 });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
  console.log(config);
}

try {
  const [cmd, channel = 'all'] = process.argv.slice(2);
  if (cmd === 'init') {
    init();
  } else {
    if (
      !['status', 'doctor', 'patch', 'unpatch'].includes(cmd) ||
      !['all', 'stable', 'ptb', 'canary'].includes(channel)
    ) {
      throw Error('Usage: xelphryn init|status|doctor|patch|unpatch [all|stable|ptb|canary]');
    }
    const found = detect().filter((x) => channel === 'all' || x.channel.toLowerCase() === channel);
    if (!found.length) throw Error('No matching Discord installations');
    for (const item of found) {
      const dir = item.resources;
      try {
        if (cmd === 'patch' || cmd === 'unpatch') {
          console.log(item.channel, (cmd === 'patch' ? patch : unpatch)(dir));
        } else {
          let writable = true;
          try {
            fs.accessSync(dir, fs.constants.W_OK);
          } catch {
            writable = false;
          }
          console.log(
            JSON.stringify({
              ...item,
              writable,
              redirect: fs.existsSync(path.join(dir, 'app')),
              backup: fs.existsSync(path.join(dir, 'xelphryn-original', 'app.asar')),
              node: process.version,
            })
          );
        }
      } catch (e) {
        console.error(item.channel, e.message);
        process.exitCode = 1;
      }
    }
  }
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
