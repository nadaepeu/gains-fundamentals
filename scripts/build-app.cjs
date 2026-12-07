// Keep the deployed classic script byte-for-byte identical to its ordered sources.
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const files = ['01-core.js','02-charts.js','03-accounting.js','03a-governance-reports.js','03b-treasury-supply.js','03c-live-vaults.js','03d-onchain-history.js','04-markets.js','05-governance-sources.js','06-ui-runtime.js'];
const bundle = files.map(file => fs.readFileSync(path.join(root, 'src', file), 'utf8')).join('');
const output = path.join(root, 'app.js');
if (process.argv.includes('--check')) {
  if (fs.readFileSync(output, 'utf8') !== bundle) {
    console.error('app.js is out of sync. Run node scripts/build-app.cjs and commit the result.');
    process.exitCode = 1;
  } else console.log('Dashboard source bundle is current.');
} else fs.writeFileSync(output, bundle);
