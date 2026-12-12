const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { test } = require('node:test');
const { build } = require('../build.cjs');
const { layout, load, root, selectVersions, versions } = require('../scripts/layout.cjs');
const { sharp } = require('../scripts/atlas.cjs');
const { inspect, validate } = require('../scripts/validate.cjs');

const standard = ['idle', 'running-right', 'running-left', 'waving', 'jumping', 'failed',
  'waiting', 'running', 'review', 'look9', 'look10'];
const directions = ['up', 'down', 'up-right', 'up-left', 'down-right', 'down-left'];
const tracked = version => path.join(root, 'previews', version, 'spritesheet.png');

test('discover version configs and reject invalid selectors', () => {
  assert.deepEqual(selectVersions([]), versions);
  assert.deepEqual(selectVersions(['v2']), ['v2']);
  assert.deepEqual(selectVersions(['v3']), ['v3']);
  assert.throws(() => selectVersions(['../v2']), /Expected one/);
  assert.throws(() => selectVersions(['v2', 'v3']), /Expected one/);
});

test('both packages have distinct IDs and point to this fork', () => {
  const repository = require('../package.json').repository.url.replace(/\.git$/, '');
  const ids = new Set();
  for (const version of versions) {
    const pet = require('../package/' + version + '/pet.json');
    assert.equal(pet.repository, repository);
    assert(!pet.description.includes(repository));
    assert.equal('v' + pet.spriteVersionNumber, version);
    assert.equal(pet.spritesheetPath, 'spritesheet.webp');
    assert(pet.id && pet.displayName && !ids.has(pet.id));
    ids.add(pet.id);
  }
  assert(ids.has('clawd--koinzhang') && ids.has('clawd-v3--koinzhang'));
});

test('V2 preserves the original 11-row layout and separate neutral slot', () => {
  const plan = load('v2');
  assert.deepEqual(plan.rows.map(r => r.state), standard);
  assert.deepEqual(plan.rows.map(r => r.count), [6, 8, 8, 4, 5, 8, 6, 6, 6, 8, 8]);
  assert.deepEqual(plan.neutral, { row: 0, column: 6, include_in_local: false });
  assert.equal(plan.rows[2].mirrorRow, 1);
  assert.equal(plan.frames.length, 73);
});

test('V3 keeps directions in Codex order, with four 120 ms steps per heading', () => {
  const plan = load('v3');
  assert.deepEqual(plan.rows.map(r => r.state), [...standard, ...directions.map(d => 'running-' + d)]);
  assert.deepEqual(plan.neutral, { row: 0, column: 6, include_in_local: true });
  assert.deepEqual(plan.rows.filter(r => r.mirror_of).map(r => r.mirrorRow), [1, 13, 15]);
  for (const r of plan.rows) {
    assert.equal(r.count, r.row === 9 || r.row === 10 ? 8 : 4);
    if (r.state.startsWith('running-')) assert.deepEqual(r.durations_ms, [120, 120, 120, 120]);
  }
  assert.equal(plan.frames.length, 76);
});

test('reject malformed timing, duplicate states, bad mirrors and invalid gaze offsets', () => {
  const modified = change => {
    const config = structuredClone(require('../config/v3.json'));
    change(config);
    return () => layout('v3', config);
  };
  assert.throws(modified(c => { c.rows[1].durations_ms[0] = 0; }), /invalid duration/);
  assert.throws(modified(c => { c.rows[1].state = 'idle'; }), /Invalid state/);
  assert.throws(modified(c => { c.rows[2].mirror_of = 'missing'; }), /invalid mirror/);
  assert.throws(modified(c => { c.rows[9].offsets[3][0] = 0.5; }), /invalid offset/);
  assert.throws(modified(c => { c.rows[10].angles.reverse(); }), /gaze order/);
  assert.throws(modified(c => { c.neutral.column = 1; }), /neutral slot/);
});

for (const version of versions) {
  const plan = load(version);
  const { cell, raw } = plan;
  test(version + ' builds from its own SVGs and matches the checked-in packages', async () => {
    const { png, website, codex, report } = await build(plan);
    assert.deepEqual(report, require('../validation/' + version + '.json'));
    assert.equal(report.animation_cells, plan.frames.length);
    assert(png.equals(await fs.readFile(tracked(version))), 'Stale PNG, run npm run sync');
    assert(website.equals(await fs.readFile(path.join(root, 'package', version, 'spritesheet.webp'))),
      'Stale WebP, run npm run sync');
    assert.equal(website.equals(codex), plan.neutral.include_in_local);
    if (!plan.neutral.include_in_local) {
      await assert.rejects(validate(plan, { png, codex: website, website }), /Local WebP differs/);
      await assert.rejects(validate(plan, { png, codex, website: codex }), /neutral cell/);
    }
  });

  test(version + ' rejects empty, stray, clipped, wrong neutral and unmirrored pixels', async () => {
    const pixels = await sharp(tracked(version)).raw().toBuffer();
    assert.throws(() => inspect(plan, Buffer.alloc(pixels.length)), /idle frame 0 is empty/);
    const corrupt = (col, row, offset, message) => {
      const at = ((row * cell.height + offset) * raw.width + col * cell.width + offset) * raw.channels;
      const data = Buffer.from(pixels);
      data[at + 3] ^= 255;
      assert.throws(() => inspect(plan, data), message);
    };
    corrupt(0, 0, 0, /touches the cell edge/);
    corrupt(7, 0, 1, /must be transparent/);
    corrupt(6, 0, 1, plan.neutral.include_in_local ? /Neutral cell/ : /must be transparent/);
    for (const r of plan.rows.filter(r => r.mirror_of)) corrupt(0, r.row, 10, /running poses differ/);
  });
}

test('all 16 gaze positions match pixel for pixel across V2 and V3', async () => {
  const gaze = async version => {
    const plan = load(version);
    assert.deepEqual(plan.cell, { width: 192, height: 208, channels: 4 });
    assert.equal(plan.columns, 8);
    assert.equal(plan.angles.length, 16);
    return sharp(tracked(version)).extract({ left: 0, top: 9 * 208, width: 1536, height: 416 }).raw().toBuffer();
  };
  assert((await gaze('v2')).equals(await gaze('v3')));
});
