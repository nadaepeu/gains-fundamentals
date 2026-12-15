// Catch stale cache-busting markers during the ordinary local release suite.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
test('dashboard release asset versions agree', () => {
  const {dashboard_version: version} = JSON.parse(read('version.json'));
  assert.match(version, /^\d+\.\d+$/);
  assert.ok(read('index.html').includes(`src="app.js?v=${version}"`), 'HTML script version mismatch');
  assert.ok(read('index.html').includes(`href="style.css?v=${version}"`), 'HTML stylesheet version mismatch');
  assert.ok(read('app.js').includes(`const DASHBOARD_VERSION='${version}'`), 'Bundle version mismatch');
  assert.ok(read('style.css').includes(`/* Dashboard version: ${version} */`), 'CSS version mismatch');
});
