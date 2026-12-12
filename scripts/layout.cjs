const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const versions = fs.readdirSync(path.join(root, 'config'))
  .filter(file => /^v[1-9]\d*\.json$/.test(file))
  .map(file => path.basename(file, '.json'))
  .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));

function selectVersions(args) {
  if (!args.length && versions.length) return versions;
  if (args.length === 1 && versions.includes(args[0])) return args;
  throw new Error('Expected one of: ' + versions.join(', '));
}

// Config order is the physical row order, including gaze rows between motion strips.
function layout(version, config) {
  const { cell: [width, height], columns, neutral } = config;
  assert([width, height, columns].every(n => Number.isInteger(n) && n > 0), 'Invalid grid');
  const cell = { width, height, channels: 4 };
  const raw = { width: width * columns, height: height * config.rows.length, channels: 4 };
  const rows = [];
  const frames = [];
  const angles = [];
  for (const [row, entry] of config.rows.entries()) {
    const { state, mirror_of, offsets } = entry;
    assert(typeof state === 'string' && /^[a-z][a-z0-9-]*$/.test(state) &&
      !rows.some(r => r.state === state), 'Invalid state: ' + state);
    const source = rows.find(r => r.state === mirror_of);
    if (mirror_of !== undefined) {
      assert(source?.durations_ms && !source.mirror_of && !entry.durations_ms && !entry.angles,
        state + ': invalid mirror source');
    }
    const durations_ms = source ? source.durations_ms : entry.durations_ms;
    const count = (entry.angles ?? durations_ms)?.length;
    assert(count > 0 && count <= columns, state + ': invalid frame count');
    if (entry.angles) {
      assert(!durations_ms && offsets?.length === count, state + ': missing gaze offsets');
      angles.push(...entry.angles);
    } else {
      assert(!offsets && durations_ms.every(t => Number.isInteger(t) && t > 0), state + ': invalid duration');
    }
    rows.push({ state, row, count, durations_ms, mirror_of, mirrorRow: source?.row });
    for (let column = 0; column < count; column++) {
      const offset = offsets?.[column];
      if (entry.angles) {
        assert(offset?.length === 2 && offset.every(Number.isInteger), state + ': invalid offset');
      }
      frames.push({ row, column, source: mirror_of ?? state, mirror: !!source,
        name: entry.angles?.[column] ?? column, offset });
    }
  }
  assert(angles.length && angles.every((angle, i) => angle === 360 * i / angles.length), 'Invalid gaze order');
  assert(rows[0].state === 'idle' && Number.isInteger(neutral.row) && Number.isInteger(neutral.column) &&
    neutral.column >= rows[neutral.row]?.count && neutral.column < columns &&
    typeof neutral.include_in_local === 'boolean', 'Invalid neutral slot');
  return { version, cell, raw, columns, rows, frames, neutral, angles };
}

function load(version) {
  assert(versions.includes(version), 'Unknown version: ' + version);
  return layout(version, require('../config/' + version + '.json'));
}

module.exports = { root, versions, selectVersions, layout, load };
