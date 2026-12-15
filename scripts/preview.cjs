const fs = require('node:fs/promises');
const path = require('node:path');
const { sharp } = require('./atlas.cjs');
const { load, selectTargets } = require('./catalog.cjs');
const { writeTarget } = require('../build.cjs');

const background = { r: 247, g: 245, b: 242 };
const matte = [background.r, background.g, background.b];
const labels = {
  idle: 'Idle', 'running-right': 'Moving right', 'running-left': 'Moving left',
  waving: 'Hello', jumping: 'Jump', failed: 'Failed', waiting: 'Waiting for input',
  running: 'Working', review: 'Unread result',
  'running-up': 'Moving up', 'running-down': 'Moving down',
  'running-up-right': 'Moving up and right', 'running-up-left': 'Moving up and left',
  'running-down-right': 'Moving down and right', 'running-down-left': 'Moving down and left',
};

function canvas(width, height, layers) {
  return sharp({ create: { width, height, channels: 4, background } })
    .composite(layers).raw().toBuffer();
}

async function gif(file, frames, width, height) {
  const raw = { width, height: height * frames.length, pageHeight: height, channels: 4 };
  // GIF timestamps have 10 ms resolution. Round cumulative time to preserve loop length.
  let elapsed = 0;
  const delay = frames.map(frame => {
    const start = Math.round(elapsed / 10);
    elapsed += frame.delay;
    return (Math.round(elapsed / 10) - start) * 10;
  });
  await sharp(Buffer.concat(frames.map(frame => frame.pixels)), { raw })
    .gif({ delay, loop: 0, keepDuplicateFrames: true, dither: 0 }).toFile(file);
}

async function preview(target) {
  const { rows, cell, version, profile, buildDir: base } = load(target);
  const name = profile.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const output = path.join(base, 'previews');
  await fs.mkdir(output, { recursive: true });
  const atlas = sharp(path.join(base, 'spritesheet.png'));
  const { width, height } = cell;
  const loops = {};
  const overview = [];
  const looks = [];
  for (const { row, state, count, durations_ms } of rows) {
    const frames = [];
    const cards = [];
    for (let index = 0; index < count; index++) {
      const image = atlas.clone().extract({ left: index * width, top: row * height, width, height });
      const pixels = await image.clone().raw().toBuffer();
      if (!durations_ms) {
        looks.push({ pixels, delay: 160 });
        continue;
      }
      const delay = durations_ms[index];
      const title = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="384" height="320">
        <g font-family="sans-serif" fill="#534D49">
          <text x="24" y="44" font-size="24">${name} ${version.toUpperCase()}</text>
          <text x="24" y="295" font-size="18">${labels[state] ?? state}</text>
          <text x="342" y="295" text-anchor="end" font-size="13">${index + 1}</text>
        </g></svg>`);
      const input = await image.png().toBuffer();
      const card = await canvas(384, 320, [{ input: title }, { input, top: 52, left: 96 }]);
      cards.push({ pixels: card, delay });
      // GIF has binary transparency. Blend translucent edges on the preview background.
      for (let p = 0; p < pixels.length; p += 4) {
        const alpha = pixels[p + 3] / 255;
        if (alpha === 0 || alpha === 1) continue;
        for (let c = 0; c < 3; c++) {
          pixels[p + c] = Math.round(pixels[p + c] * alpha + matte[c] * (1 - alpha));
        }
        pixels[p + 3] = 255;
      }
      frames.push({ pixels, input, delay });
    }
    if (!durations_ms) continue;
    loops[state] = frames;
    overview.push(...cards, ...cards);
    await gif(path.join(output, state + '.gif'), frames, width, height);
  }
  await gif(path.join(output, 'all-states.gif'), overview, 384, 320);
  await gif(path.join(output, 'idle-jump-idle.gif'), [...loops.idle, ...loops.jumping, ...loops.idle], width, height);
  await gif(path.join(output, 'look-loop.gif'), looks, width, height);
  if (loops['running-up']) await compass(output, loops, name);
  console.log('Wrote build/' + target.key + '/previews/');
  return loops;
}

async function compass(output, loops, name) {
  const headings = ['up-left', 'up', 'up-right', 'left', null, 'right', 'down-left', 'down', 'down-right'];
  const title = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="576" height="576">
    <path stroke="#DEDAD4" d="M192 12V564M384 12V564M12 192H564M12 384H564"/>
    <g text-anchor="middle" font-family="sans-serif">
      <text x="288" y="283" font-size="24" font-weight="bold" fill="#443A36">${name}</text>
      <text x="288" y="308" font-size="16" fill="#A54E34">8 directions</text>
    </g></svg>`);
  const frames = [];
  for (const [i, { delay }] of loops['running-up'].entries()) {
    const layers = [{ input: title }];
    for (const [n, dir] of headings.entries()) {
      if (!dir) continue;
      const { input } = loops['running-' + dir][i];
      layers.push({ input, left: n % 3 * 192, top: Math.floor(n / 3) * 192 - 22 });
    }
    frames.push({ pixels: await canvas(576, 576, layers), delay });
  }
  await gif(path.join(output, 'directions.gif'), frames, 576, 576);
}

async function compare(output, v2, v3) {
  const frames = [];
  for (const state of ['running', 'review', 'jumping', 'waiting', 'failed']) {
    const title = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="440" height="266">
      <path stroke="#DEDAD4" d="M220 20V246"/>
      <g text-anchor="middle" font-family="sans-serif" font-size="16" font-weight="bold">
        <text x="110" y="36" fill="#20605D">V2 · ${state}</text>
        <text x="330" y="36" fill="#A34E2B">V3 · ${state}</text>
      </g></svg>`);
    // Advance either strip at its own next boundary, keeping the two timelines in sync.
    const a = v2[state], b = v3[state], loop = [];
    let i = 0, j = 0, left = a[0].delay, right = b[0].delay;
    while (i < a.length || j < b.length) {
      const delay = Math.min(left, right);
      const pixels = await canvas(440, 266, [{ input: title },
        { input: a[i % a.length].input, left: 14, top: 40 }, { input: b[j % b.length].input, left: 234, top: 40 }]);
      loop.push({ pixels, delay });
      left -= delay;
      right -= delay;
      if (!left) left = a[++i % a.length].delay;
      if (!right) right = b[++j % b.length].delay;
    }
    frames.push(...loop, ...loop);
  }
  await gif(path.join(output, 'v2-v3.gif'), frames, 440, 266);
}

async function main() {
  const targets = selectTargets(process.argv.slice(2));
  let previous;
  for (const target of targets) {
    await writeTarget(target);
    const loops = await preview(target);
    // Discovery groups versions by pet in numeric order.
    if (target.version === 'v3' && previous?.slug === target.slug) {
      await compare(path.dirname(target.buildDir), previous.loops, loops);
    }
    previous = target.version === 'v2' ? { slug: target.slug, loops } : null;
  }
  await require('./viewer.cjs').writeViewer(false, targets);
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
