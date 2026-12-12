const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { sharp } = require('./atlas.cjs');

function inspect({ cell, columns, rows, raw, neutral }, atlas) {
  const margins = {};
  let occupied = 0;
  for (const { row, state, count, mirrorRow } of rows) {
    for (let col = 0; col < columns; col++) {
      const isNeutral = neutral.include_in_local && row === neutral.row && col === neutral.column;
      let margin = Infinity;
      for (let y = 0; y < cell.height; y++) {
        const start = (row * cell.height + y) * raw.width + col * cell.width;
        for (let x = 0; x < cell.width; x++) {
          const p = (start + x) * raw.channels;
          if (atlas[p + 3]) {
            margin = Math.min(margin, x, y, cell.width - x - 1, cell.height - y - 1);
          }
          if (isNeutral) {
            const source = (y * raw.width + x) * raw.channels;
            assert.equal(atlas.readUInt32LE(p), atlas.readUInt32LE(source), 'Neutral cell differs from idle');
          }
          if (mirrorRow !== undefined && col < count) {
            const delta = (mirrorRow - row) * cell.height * raw.width + cell.width - 1 - 2 * x;
            assert.equal(atlas.readUInt32LE(p), atlas.readUInt32LE(p + delta * raw.channels),
              state + ': running poses differ');
          }
        }
      }
      if (isNeutral) continue;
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

async function decode(raw, bytes, format) {
  const image = sharp(bytes);
  const info = await image.metadata();
  assert.equal(info.format, format);
  assert.equal(info.width, raw.width);
  assert.equal(info.height, raw.height);
  assert(info.hasAlpha, 'Expected a transparent ' + format);
  return image.raw().toBuffer();
}

async function validate(plan, { png, codex, website }) {
  const { cell, raw, neutral } = plan;
  const atlas = await decode(raw, png, 'png');
  const metrics = inspect(plan, atlas);
  assert(atlas.equals(await decode(raw, codex, 'webp')), 'Local WebP differs from PNG');
  const web = await decode(raw, website, 'webp');
  for (let y = 0; y < cell.height; y++) {
    const from = y * raw.width * raw.channels;
    const offset = ((neutral.row * cell.height + y) * raw.width + neutral.column * cell.width) * raw.channels;
    const length = cell.width * raw.channels;
    assert(web.subarray(offset, offset + length).equals(atlas.subarray(from, from + length)),
      'Distribution neutral cell differs from idle');
    if (!neutral.include_in_local) web.fill(0, offset, offset + length);
  }
  assert(web.equals(atlas), 'Distribution pixels differ outside the neutral cell');

  const sha256 = data => createHash('sha256').update(data).digest('hex');
  const slot = [neutral.row, neutral.column];
  return {
    dimensions: [raw.width, raw.height],
    ...metrics,
    look_directions: plan.angles.length,
    walking_rows_mirrored: plan.rows.some(row => row.mirror_of),
    ...(neutral.include_in_local ? { neutral_cell: slot } : { website_added_neutral_cell: slot }),
    api_png_sha256: sha256(png),
    codex_webp_sha256: sha256(codex),
    website_webp_sha256: sha256(website),
  };
}

module.exports = { inspect, validate };
