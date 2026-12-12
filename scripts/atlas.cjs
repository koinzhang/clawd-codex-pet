const assert = require('node:assert/strict');
const path = require('node:path');
const sharp = require(process.env.SHARP_MODULE || 'sharp');
const { root } = require('./layout.cjs');

async function render({ version, cell }, frame) {
  const { width, height, channels } = cell;
  const filename = String(frame.name).padStart(2, '0') + '.svg';
  const source = path.join(root, 'svg', version, frame.source, filename);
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

function place({ cell, raw }, atlas, pixels, frame) {
  const { width, height, channels } = cell;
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
      const to = ((top + y + dy) * raw.width + left + x + dx) * channels;
      atlas.writeUInt32LE(pixels.readUInt32LE(from), to);
    }
  }
}

async function renderAtlas(plan) {
  const { raw } = plan;
  const atlas = Buffer.alloc(raw.width * raw.height * raw.channels);
  for (const frame of plan.frames) place(plan, atlas, await render(plan, frame), frame);
  return atlas;
}

// Both distribution sheets need a neutral pose. V2 local leaves this slot empty.
function withNeutral({ cell, raw, neutral }, atlas) {
  const sheet = Buffer.from(atlas);
  const start = (neutral.row * cell.height * raw.width + neutral.column * cell.width) * raw.channels;
  for (let y = 0; y < cell.height; y++) {
    const from = y * raw.width * raw.channels;
    atlas.copy(sheet, start + from, from, from + cell.width * raw.channels);
  }
  return sheet;
}

module.exports = { renderAtlas, sharp, withNeutral };
