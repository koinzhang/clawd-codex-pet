const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { writeTarget } = require('../build.cjs');
const { discover, load, selectTargets } = require('../scripts/catalog.cjs');
const { renderViewer } = require('../scripts/viewer.cjs');

test('selectors support all pets, one pet, one version and Clawd shortcuts', () => {
  const targets = discover();
  const keys = (...args) => selectTargets(args, targets).map(t => t.key);
  assert.deepEqual(keys(), targets.map(t => t.key));
  assert.deepEqual(keys('clawd'), targets.filter(t => t.slug === 'clawd').map(t => t.key));
  for (const version of ['v2', 'v3']) {
    assert.deepEqual(keys('clawd', version), ['clawd/' + version]);
    assert.deepEqual(keys(version), keys('clawd', version));
  }
  for (const args of [['../v2'], ['v2', 'v3'], ['clawd', '../v2'], ['clawd', 'v2', 'extra']]) {
    assert.throws(() => keys(...args), /Expected/);
  }
});

// Exercise discovery with independent, same-version inputs and no checked-in test artwork.
function fixture(base, slug, color) {
  const dir = path.join(base, 'pets', slug);
  const put = (file, value) => {
    const dest = path.join(dir, file);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, typeof value === 'string' ? value : JSON.stringify(value));
  };
  put('profile.json', { name: slug });
  put('config/v2.json', require('../pets/clawd/config/v2.json'));
  put('package/v2/pet.json', {
    id: slug, displayName: slug, spriteVersionNumber: 2, spritesheetPath: 'spritesheet.webp',
  });
  const [target] = selectTargets([slug], discover(base));
  for (const { source, mirror, name } of load(target).frames) {
    if (!mirror) put('svg/v2/' + source + '/' + String(name).padStart(2, '0') + '.svg',
      '<svg xmlns="http://www.w3.org/2000/svg" width="192" height="208">' +
      '<rect x="20" y="20" width="80" height="60" fill="' + color + '"/></svg>');
  }
  return target;
}

test('two pets sharing V2 build, sync and preview independently', async t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'pets-'));
  t.after(() => fs.rmSync(base, { recursive: true, force: true }));
  const a = fixture(base, 'first', 'red');
  const b = fixture(base, 'second', 'blue');
  const targets = discover(base);
  assert.throws(() => selectTargets(['second', 'v3'], targets), /Expected/);
  await writeTarget(a, true);
  assert(!fs.existsSync(b.buildDir));
  assert(!fs.existsSync(b.previewDir));
  const first = fs.readFileSync(path.join(a.packageDir, 'spritesheet.webp'));
  await writeTarget(b, true);
  const html = await renderViewer(({ packageDir }) =>
    fs.promises.readFile(path.join(packageDir, 'spritesheet.webp')), targets);
  const catalog = JSON.parse(html.match(/<script id="data" type="application\/json">([^<]+)<\/script>/)[1]);
  for (const target of targets) {
    const { slug, buildDir, packageDir, previewDir, reportFile } = target;
    assert.equal(JSON.parse(fs.readFileSync(path.join(buildDir, 'codex/pet.json'))).id, slug);
    assert(fs.existsSync(path.join(previewDir, 'spritesheet.png')));
    assert.equal(JSON.parse(fs.readFileSync(reportFile)).animation_cells, 73);
    const bytes = fs.readFileSync(path.join(packageDir, 'spritesheet.webp'));
    assert.equal(bytes.equals(first), slug === 'first');
    assert.deepEqual(Object.keys(catalog[slug].versions), ['v2']);
    assert.equal(catalog[slug].versions.v2.image, 'data:image/webp;base64,' + bytes.toString('base64'));
  }
  fs.writeFileSync(path.join(b.packageDir, 'pet.json'), a.manifest);
  assert.throws(() => discover(base), /Duplicate pet ID/);
});
