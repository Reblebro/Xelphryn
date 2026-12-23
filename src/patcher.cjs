'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const hash = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');

function atomic(file, data) {
  const tmp = file + '.' + crypto.randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, data, { flag: 'wx', mode: 0o600 });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

function patch(resources) {
  const original = path.join(resources, 'app.asar');
  const originalUnpacked = path.join(resources, 'app.asar.unpacked');
  const origDir = path.join(resources, 'xelphryn-original');
  const backup = path.join(origDir, 'app.asar');
  const backupUnpacked = path.join(origDir, 'app.asar.unpacked');
  const manifest = path.join(origDir, 'app.asar.sha256');
  const app = path.join(resources, 'app');

  if (fs.existsSync(app) || fs.existsSync(origDir)) {
    throw Error('Existing app or xelphryn-original directory; refusing overwrite');
  }
  if (!fs.existsSync(original)) {
    throw Error('Missing app.asar in ' + resources);
  }

  const digest = hash(original);
  const stageOrig = fs.mkdtempSync(path.join(resources, '.xelphryn-orig-'));
  const stageApp = fs.mkdtempSync(path.join(resources, '.xelphryn-app-'));

  try {
    atomic(path.join(stageOrig, 'app.asar.sha256'), digest);
    fs.renameSync(original, path.join(stageOrig, 'app.asar'));
    if (fs.existsSync(originalUnpacked)) {
      fs.renameSync(originalUnpacked, path.join(stageOrig, 'app.asar.unpacked'));
    }
    if (hash(path.join(stageOrig, 'app.asar')) !== digest) {
      throw Error('Backup verification failed');
    }

    fs.writeFileSync(
      path.join(stageApp, 'package.json'),
      JSON.stringify({ name: 'xelphryn-bootstrap', main: 'index.cjs' })
    );
    for (const name of ['bootstrap', 'preload', 'webpack', 'theme', 'runtime', 'ui']) {
      fs.copyFileSync(path.join(__dirname, name + '.cjs'), path.join(stageApp, name + '.cjs'));
    }
    fs.writeFileSync(path.join(stageApp, 'index.cjs'), "require('./bootstrap.cjs');\n");
    fs.writeFileSync(
      path.join(stageApp, 'xelphryn.json'),
      JSON.stringify(
        Object.fromEntries(
          fs.readdirSync(stageApp).map((name) => [name, hash(path.join(stageApp, name))])
        )
      )
    );

    fs.renameSync(stageOrig, origDir);
    fs.renameSync(stageApp, app);
  } catch (err) {
    if (fs.existsSync(path.join(stageOrig, 'app.asar')) && !fs.existsSync(original)) {
      try { fs.renameSync(path.join(stageOrig, 'app.asar'), original); } catch {}
    }
    if (fs.existsSync(path.join(stageOrig, 'app.asar.unpacked')) && !fs.existsSync(originalUnpacked)) {
      try { fs.renameSync(path.join(stageOrig, 'app.asar.unpacked'), originalUnpacked); } catch {}
    }
    throw err;
  } finally {
    fs.rmSync(stageOrig, { recursive: true, force: true });
    fs.rmSync(stageApp, { recursive: true, force: true });
  }

  return digest;
}

function unpatch(resources) {
  const original = path.join(resources, 'app.asar');
  const originalUnpacked = path.join(resources, 'app.asar.unpacked');
  const origDir = path.join(resources, 'xelphryn-original');
  const backup = path.join(origDir, 'app.asar');
  const backupUnpacked = path.join(origDir, 'app.asar.unpacked');
  const manifest = path.join(origDir, 'app.asar.sha256');
  const app = path.join(resources, 'app');

  if (!fs.existsSync(backup) || !fs.existsSync(manifest) || !fs.existsSync(app)) {
    throw Error('Incomplete Xelphryn installation; refusing unpatch');
  }
  if (fs.existsSync(original)) {
    throw Error('Target app.asar already exists; refusing overwrite');
  }

  const digest = fs.readFileSync(manifest, 'utf8');
  if (hash(backup) !== digest) {
    throw Error('Integrity mismatch');
  }

  const receipt = JSON.parse(fs.readFileSync(path.join(app, 'xelphryn.json'), 'utf8'));
  const names = [
    'bootstrap.cjs',
    'index.cjs',
    'package.json',
    'preload.cjs',
    'runtime.cjs',
    'theme.cjs',
    'ui.cjs',
    'webpack.cjs',
  ];
  if (
    fs.readdirSync(app).sort().join(',') !== [...names, 'xelphryn.json'].sort().join(',') ||
    names.some((n) => hash(path.join(app, n)) !== receipt[n]) ||
    JSON.parse(fs.readFileSync(path.join(app, 'package.json'), 'utf8')).name !== 'xelphryn-bootstrap'
  ) {
    throw Error('Unknown or modified app directory');
  }

  fs.renameSync(backup, original);
  if (fs.existsSync(backupUnpacked)) {
    fs.renameSync(backupUnpacked, originalUnpacked);
  }
  fs.rmSync(app, { recursive: true, force: true });
  fs.rmSync(origDir, { recursive: true, force: true });
  return digest;
}

module.exports = { patch, unpatch };

if (require.main === module) {
  const [flag, dir] = process.argv.slice(2);
  if (!dir || !['--patch', '--unpatch'].includes(flag)) {
    throw Error('Usage: patcher.cjs --patch|--unpatch resources');
  }
  console.log((flag === '--patch' ? patch : unpatch)(dir));
}
