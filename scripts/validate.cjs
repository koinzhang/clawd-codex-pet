const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { animation, cell, columns, neutral, raw, sharp } = require('./atlas.cjs');

function inspect(atlas) {
  const margins = {};
  let occupied = 0;
  for (let row = 0; row < raw.height / cell.height; row++) {
    const state = animation.rows[row]?.state ?? 'look' + row;
    const count = animation.rows[row]?.frames ?? columns;
    for (let col = 0; col < columns; col++) {
      let margin = Infinity;
      for (let y = 0; y < cell.height; y++) {
        const start = (row * cell.height + y) * raw.width + col * cell.width;
        for (let x = 0; x < cell.width; x++) {
          const p = (start + x) * raw.channels;
          if (atlas[p + 3]) {
            margin = Math.min(margin, x, y, cell.width - x - 1, cell.height - y - 1);
          }
          if (row === 1) {
            const mirror = p + (cell.height * raw.width + cell.width - 1 - 2 * x) * raw.channels;
            assert.equal(atlas.readUInt32LE(p), atlas.readUInt32LE(mirror), 'Running poses differ');
          }
        }
      }
      const label = state + ' frame ' + col;
      if (col >= count) {
        assert.equal(margin, Infinity, label + ' must be transparent');
        continue;
      }
      assert(Number.isFinite(margin), label + ' is empty');
      assert(margin > 0, label + ' touches the cell edge');
      margins[state] = Math.min(margins[state] ?? Infinity, margin);
      occupied++;
    }
  }
  return { animation_cells: occupied, minimum_edge_clearance_px: margins };
}

async function decode(bytes, format) {
  const image = sharp(bytes);
  const info = await image.metadata();
  assert.equal(info.format, format);
  assert.equal(info.width, raw.width);
  assert.equal(info.height, raw.height);
  assert(info.hasAlpha, 'Expected a transparent ' + format);
  return image.raw().toBuffer();
}

async function validate({ png, codex, website }) {
  const atlas = await decode(png, 'png');
  const metrics = inspect(atlas);
  assert(atlas.equals(await decode(codex, 'webp')), 'Local WebP differs from PNG');
  const web = await decode(website, 'webp');
  for (let y = 0; y < cell.height; y++) {
    const from = y * raw.width * raw.channels;
    const offset = ((neutral.row * cell.height + y) * raw.width + neutral.column * cell.width) * raw.channels;
    const length = cell.width * raw.channels;
    assert(web.subarray(offset, offset + length).equals(atlas.subarray(from, from + length)),
      'Website neutral cell differs from idle');
    web.fill(0, offset, offset + length);
  }
  assert(web.equals(atlas), 'Website pixels differ outside the neutral cell');

  const sha256 = data => createHash('sha256').update(data).digest('hex');
  return {
    dimensions: animation.atlas,
    ...metrics,
    look_directions: animation.look_directions_clockwise_degrees.length,
    walking_rows_mirrored: true,
    website_added_neutral_cell: [neutral.row, neutral.column],
    api_png_sha256: sha256(png),
    codex_webp_sha256: sha256(codex),
    website_webp_sha256: sha256(website),
  };
}

module.exports = { inspect, validate };
