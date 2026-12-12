const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '../..');
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
const stableVersion = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
assert.match(version, stableVersion, 'package.json must contain a stable SemVer version');
assert.equal((changelog.match(/^## \[Unreleased\]$/gm) || []).length, 1, 'Keep one Unreleased section');

const releases = [...changelog.matchAll(/^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})$/gm)];
assert.equal(releases[0]?.[1], version, 'The newest release heading must match package.json');
assert.equal(new Set(releases.map(match => match[1])).size, releases.length, 'Release versions must be unique');
console.log(`Release metadata PASS: ${version}`);

if (process.argv.includes('--artifact')) {
  const sourceMaps = fs.readdirSync(path.join(root, 'dist'), { recursive: true }).filter(name => name.endsWith('.map'));
  assert.deepEqual(sourceMaps, [], 'Production output must not include source maps');
  const html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  assert.ok(
    html.includes(`'${version}'`) || html.includes(`"${version}"`),
    `dist/index.html does not contain version ${version}; rebuild after changing the version`,
  );
  const exports = {};
  const source = fs.readFileSync(path.join(root, 'src/utils/changelog.ts'), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(compiled, { exports, __APP_VERSION__: version });
  const latest = exports.getChangelogEntries()[0];
  assert.ok(latest?.items.length > 0, 'The latest player changelog must not be empty');
  for (const item of latest.items) {
    assert.ok(html.includes(item), `dist/index.html is missing player note: ${item}; rebuild after updating notes`);
  }
  assert.ok(fs.statSync(path.join(root, 'dist/preset-package/index.js')).isFile(), 'Preset bundle is missing');
  assert.ok(fs.statSync(path.join(root, 'dist/assets')).isDirectory(), 'Asset directory is missing');
  console.log(`Artifact PASS: ${version}, latest player notes ${latest.items.length}/${latest.items.length}`);
}
