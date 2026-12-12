const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { test } = require('node:test');
const { build } = require('../build.cjs');
const { animation, cell, frames, raw, root, sharp } = require('../scripts/atlas.cjs');
const { inspect, validate } = require('../scripts/validate.cjs');
const manifest = require('../package/pet.json');

test('fork manifest describes this repository and points to the generated WebP', () => {
  const repository = require('../package.json').repository.url.replace(/\.git$/, '');
  assert.equal(manifest.repository, repository);
  assert(!manifest.description.includes(repository));
  assert.equal(manifest.id, 'clawd--koinzhang');
  assert.equal(manifest.displayName, 'Clawd');
  assert.equal(manifest.spritesheetPath, 'spritesheet.webp');
  assert.equal(manifest.spriteVersionNumber, 2);
});

test('frame plan has 73 cells from 65 SVGs and keeps all 16 directions in order', () => {
  const plan = frames();
  assert.equal(plan.length, 73);
  assert.equal(new Set(plan.map(f => f.source + '/' + f.name)).size, 65);
  assert.deepEqual(plan.filter(f => f.offset).map(f => f.name),
    Array.from({ length: 16 }, (_, i) => i * 22.5));
});

test('reject malformed timing, row order and registration metadata', () => {
  const config = structuredClone(animation);
  config.rows[0].durations_ms[0] = 0;
  assert.throws(() => frames(config), /invalid duration/);
  const wrongRow = structuredClone(animation);
  wrongRow.rows[1].row = 2;
  assert.throws(() => frames(wrongRow), /animation rows/);
  const wrongOffset = structuredClone(animation);
  wrongOffset.look_registration_offsets_px[3][0] = 0.5;
  assert.throws(() => frames(wrongOffset), /Invalid offset/);
});

test('a clean build matches both tracked atlases and the validation report', async () => {
  const { png, website, report } = await build();
  for (const [file, bytes] of [['spritesheet.png', png], ['package/spritesheet.webp', website]]) {
    const saved = await fs.readFile(path.join(root, file));
    assert(saved.equals(bytes), file + ' is stale. Run npm run sync and review the diff.');
  }
  assert.deepEqual(report, require('../validation.json'));
  assert.equal(report.animation_cells, 73);
  assert.deepEqual(report.website_added_neutral_cell, [0, 6]);
});

test('reject empty frames, edge pixels, stray pixels and broken mirrors', async () => {
  const pixels = await sharp(path.join(root, 'spritesheet.png')).raw().toBuffer();
  const byte = (x, y) => (y * raw.width + x) * raw.channels;
  assert.throws(() => inspect(Buffer.alloc(pixels.length)), /idle frame 0 is empty/);
  for (const [x, y, message] of [
    [0, 0, /touches the cell edge/],
    [6 * cell.width + 1, 1, /must be transparent/],
    [10, 2 * cell.height + 10, /Running poses differ/],
  ]) {
    const corrupted = Buffer.from(pixels);
    corrupted[byte(x, y) + 3] = 255;
    assert.throws(() => inspect(corrupted), message);
  }
});

test('the website and Codex packages are not interchangeable', async () => {
  const { png, codex, website } = await build();
  await assert.rejects(validate({ png, codex: website, website }), /Local WebP differs/);
  await assert.rejects(validate({ png, codex, website: codex }), /neutral cell/);
});
