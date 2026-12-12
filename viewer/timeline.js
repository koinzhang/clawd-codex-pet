// The same elapsed time drives both pets, even when their frame counts differ.
const headings = ['up', 'up-right', 'right', 'down-right', 'down', 'down-left', 'left', 'up-left'];

function motion(rows, action, heading, lastSide) {
  if (action === 'look') {
    return rows.filter(row => row.angles).flatMap(row =>
      row.angles.map((angle, column) => ({ row: row.row, column, angle, ms: 160 })));
  }
  let state = action;
  if (action === 'move') {
    state = 'running-' + headings[heading];
    // The two-direction client retains its last horizontal heading on vertical motion.
    if (!rows.some(row => row.state === state)) state = 'running-' + lastSide;
  }
  const row = rows.find(entry => entry.state === state);
  return row.durations_ms.map((ms, column) => ({ row: row.row, column, ms }));
}

function frameAt(frames, elapsed) {
  const duration = frames.reduce((sum, frame) => sum + frame.ms, 0);
  let remaining = elapsed % duration;
  for (const [index, frame] of frames.entries()) {
    if (remaining < frame.ms) return { index, frame, duration, remaining: frame.ms - remaining };
    remaining -= frame.ms;
  }
}

function direction(x, y, count) {
  return Math.round(Math.atan2(x, -y) * count / (2 * Math.PI) + count) % count;
}

if (typeof module !== 'undefined') module.exports = { motion, frameAt, direction };
