const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require(process.env.SHARP_MODULE || 'sharp');
const animation = require('../animation.json');

const [width, height] = animation.cell;
const [atlasWidth, atlasHeight] = animation.atlas;
const columns = atlasWidth / width;
const channels = 4;
const raw = { width: atlasWidth, height: atlasHeight, channels };
const cell = { width, height, channels };
const root = path.resolve(__dirname, '..');
const neutral = { row: 0, column: 6 };

function frames(config = animation) {
  const { rows, look_directions_clockwise_degrees: angles, look_registration_offsets_px: offsets } = config;
  assert.deepEqual(config.cell, [192, 208], 'Unexpected v2 cell size');
  assert.deepEqual(config.atlas, [1536, 2288], 'Unexpected v2 atlas size');
  // The row order and number of occupied cells are part of the Codex v2 format.
  assert.deepEqual(rows.map(r => [r.row, r.state, r.frames]), [
    [0, 'idle', 6], [1, 'running-right', 8], [2, 'running-left', 8],
    [3, 'waving', 4], [4, 'jumping', 5], [5, 'failed', 8],
    [6, 'waiting', 6], [7, 'running', 6], [8, 'review', 6],
  ], 'Unexpected v2 animation rows');
  assert.equal(rows[2].mirror_of, 'running-right', 'Left runs must mirror right runs');
  const result = [];
  for (const row of rows) {
    const { state, frames, durations_ms, mirror_of } = row;
    if (row.row !== 2) assert.equal(mirror_of, undefined, state + ': unexpected mirror source');
    assert.equal(durations_ms.length, frames, state + ': missing frame duration');
    assert(durations_ms.every(ms => Number.isInteger(ms) && ms > 0), state + ': invalid duration');
    for (let column = 0; column < frames; column++) {
      result.push({ row: row.row, column, source: mirror_of ?? state, name: column, mirror: !!mirror_of });
    }
  }
  assert.equal(angles.length, 16, 'Expected 16 gaze angles');
  assert.equal(offsets.length, angles.length, 'Each gaze angle needs a registration offset');
  angles.forEach((angle, i) => {
    const row = rows.length + Math.floor(i / columns);
    assert.equal(angle, i * 360 / angles.length, 'Invalid clockwise gaze order');
    const offset = offsets[i];
    assert(offset.length === 2 && offset.every(Number.isInteger), 'Invalid offset for ' + angle);
    result.push({ row, column: i % columns, source: 'look' + row, name: angle, offset });
  });
  return result;
}

async function render(frame) {
  const filename = String(frame.name).padStart(2, '0') + '.svg';
  const source = path.join(root, 'svg', frame.source, filename);
  let image = sharp(source);
  if (frame.mirror) image = image.flop();

  const { data, info } = await image.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert(info.width === width && info.height === height && info.channels === channels,
    source + ': unexpected frame dimensions or channels');
  if (!frame.offset) return data;

  // Preserve the original look renderer's rounding on partially transparent pixels.
  return sharp({ create: { ...cell, background: '#00000000' } })
    .composite([{ input: data, raw: cell }]).raw().toBuffer();
}

function place(atlas, pixels, frame) {
  const [dx, dy] = frame.offset ?? [0, 0];
  const threshold = frame.offset ? 16 : 0;
  const left = frame.column * width;
  const top = frame.row * height;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * channels;
      if (pixels[from + 3] <= threshold) continue;
      if (x + dx < 0 || x + dx >= width || y + dy < 0 || y + dy >= height) {
        throw new Error(frame.source + '/' + frame.name + ': registration clips visible pixels');
      }
      const to = ((top + y + dy) * atlasWidth + left + x + dx) * channels;
      atlas.writeUInt32LE(pixels.readUInt32LE(from), to);
    }
  }
}

async function renderAtlas() {
  const atlas = Buffer.alloc(atlasWidth * atlasHeight * channels);
  for (const frame of frames()) place(atlas, await render(frame), frame);
  return atlas;
}

function websiteAtlas(atlas) {
  // The community package alone duplicates idle frame 0 in the neutral slot.
  const web = Buffer.from(atlas);
  for (let y = 0; y < height; y++) {
    const from = y * atlasWidth * channels;
    const to = from + (neutral.row * height * atlasWidth + neutral.column * width) * channels;
    atlas.copy(web, to, from, from + width * channels);
  }
  return web;
}

module.exports = { animation, cell, columns, frames, neutral, raw, renderAtlas, root, sharp, websiteAtlas };
