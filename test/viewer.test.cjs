const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { root } = require('../scripts/catalog.cjs');
const { renderViewer } = require('../scripts/viewer.cjs');
const { motion, frameAt, direction } = require('../viewer/timeline.js');

const html = fs.readFileSync(path.join(root, 'previews/index.html'), 'utf8');
const catalog = JSON.parse(html.match(/<script id="data" type="application\/json">([^<]+)<\/script>/)[1]);
const { v2, v3 } = catalog.clawd.versions;

test('offline viewer matches the template, version configs and all packaged sheets', async () => {
  const expected = await renderViewer(({ packageDir }) =>
    fs.promises.readFile(path.join(packageDir, 'spritesheet.webp')));
  assert(html === expected, 'Run npm run sync to update previews/index.html');
  for (const pet of [v2, v3]) assert.match(pet.image, /^data:image\/webp;base64,UklGR/);
});

test('same timestamp selects each version’s own frame at boundaries and on wrap', () => {
  const idle = [v2, v3].map(pet => motion(pet.rows, 'idle'));
  const at = ms => idle.map(frames => frameAt(frames, ms).index);
  assert.deepEqual(at(1679), [0, 0]);
  assert.deepEqual(at(1680), [1, 0]);
  assert.deepEqual(at(2010), [1, 1]);
  assert.deepEqual(at(6599), [5, 3]);
  assert.deepEqual(at(6600), [0, 0]);
  assert.equal(frameAt(idle[1], 1680).remaining, 330);
});

test('movement resolves mirrors and preserves V2 horizontal heading on vertical motion', () => {
  const rows = [11, 13, 1, 15, 12, 16, 2, 14];
  for (const [heading, row] of rows.entries()) {
    const frames = motion(v3.rows, 'move', heading);
    assert.equal(frames[0].row, row);
    assert.equal(frameAt(frames, 0).duration, 480);
  }
  for (const [side, row] of [['right', 1], ['left', 2]]) {
    const frames = motion(v2.rows, 'move', 0, side);
    assert.equal(frames[0].row, row);
    assert.equal(frameAt(frames, 0).duration, 1060);
  }
  assert.equal(direction(-1, -1, 8), 7);
});

test('clockwise pointer angles map to the correct gaze cells on both sheets', () => {
  for (const pet of [v2, v3]) {
    const gaze = motion(pet.rows, 'look');
    assert.equal(gaze.length, 16);
    for (const [i, frame] of gaze.entries()) {
      const rad = frame.angle * Math.PI / 180;
      assert.equal(direction(Math.sin(rad), -Math.cos(rad), 16), i);
      assert.equal(frame.row, i < 8 ? 9 : 10);
      assert.equal(frame.column, i % 8);
    }
  }
});
