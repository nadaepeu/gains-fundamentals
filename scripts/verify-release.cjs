// Offline verification of the exact checkout that Pages will serve.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name));
const json = name => JSON.parse(read(name));
const {dashboard_version: version} = json('version.json');
assert.match(version, /^\d+\.\d+$/);
assert.ok(read('index.html').toString().includes(`src="app.js?v=${version}"`), 'HTML script version mismatch');
assert.ok(read('index.html').toString().includes(`href="style.css?v=${version}"`), 'HTML stylesheet version mismatch');
assert.ok(read('app.js').toString().includes(`const DASHBOARD_VERSION='${version}'`), 'Bundle version mismatch');
assert.ok(read('style.css').toString().includes(`/* Dashboard version: ${version} */`), 'CSS version mismatch');
const publication = require('./public-data.cjs').openPublication(root);
const manifest = publication.manifest;
assert.equal(manifest.schema, 1);
assert.ok(manifest.files?.['metrics.json'], 'Metrics missing from manifest');
for (const [name, meta] of Object.entries(manifest.files)) {
  assert.match(name, /^(metrics(?:-part-\d{4})?|governance_(?:audit|daily)|governance-\d{4}-(?:0[1-9]|1[0-2])|governance-(?:recent|\d{4}-(?:0[1-9]|1[0-2]))-part-\d{4}|delisting-(?:summary|baselines|cex-daily|dex-depth|execution-quotes|exchange-flows|lp-flows|pol|coverage|manifest))\.json$/);
  const raw = publication.logical(name);
  assert.equal(raw.length, meta.bytes, `Byte count: ${name}`);
  assert.equal(crypto.createHash('sha256').update(raw).digest('hex'), meta.sha256, `Checksum: ${name}`);
  JSON.parse(raw);
}
const core = json('metrics.json');
const listed = new Set();
for (const field of core.aggregates?._publication_parts?.fields || []) {
  for (const part of field.parts) {
    assert.ok(!listed.has(part.file), `Duplicate metrics part: ${part.file}`);
    listed.add(part.file);
    assert.deepEqual(manifest.files[part.file], {bytes:part.bytes,sha256:part.sha256}, `Part descriptor: ${part.file}`);
  }
}
for (const name of Object.keys(manifest.files)) if (/^metrics-part-/.test(name)) assert.ok(listed.has(name), `Unreferenced metrics part: ${name}`);
require('../tests/metrics-fixture.cjs').readMetricsFixture(root).then(data => {
  assert.equal(data.schema, 1);
  assert.ok(data.chains?.length && data.summary, 'Invalid metrics structure');
  console.log(`Release ${version}: asset versions, ${Object.keys(manifest.files).length} logical public checksums, ${publication.chunks.size} compressed chunks and complete metrics verified.`);
}).catch(error => { console.error(error); process.exitCode = 1; });
