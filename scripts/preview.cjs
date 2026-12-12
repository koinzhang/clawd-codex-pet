const fs = require('node:fs/promises');
const path = require('node:path');
const { animation, cell, columns, root, sharp } = require('./atlas.cjs');

const output = path.join(root, 'build', 'previews');
const labels = {
  idle: 'Idle', 'running-right': 'Moving right', 'running-left': 'Moving left',
  waving: 'Hello', jumping: 'Jump', failed: 'Failed', waiting: 'Waiting for input',
  running: 'Working', review: 'Unread result',
};

async function gif(name, frames, width = cell.width, height = cell.height) {
  const raw = { width, height: height * frames.length, pageHeight: height, channels: 4 };
  const delay = frames.map(frame => frame.delay);
  await sharp(Buffer.concat(frames.map(frame => frame.pixels)), { raw })
    .gif({ delay, loop: 0, keepDuplicateFrames: true, dither: 0 })
    .toFile(path.join(output, name + '.gif'));
}

async function preview() {
  await fs.mkdir(output, { recursive: true });
  const atlas = sharp(path.join(root, 'build', 'spritesheet.png'));
  const { width, height } = cell;
  const loops = {};
  const overview = [];
  const background = { r: 247, g: 245, b: 242 };
  const rgb = [background.r, background.g, background.b];
  for (const { row, state, durations_ms } of animation.rows) {
    const frames = [];
    const cards = [];
    for (const [index, delay] of durations_ms.entries()) {
      const image = atlas.clone().extract({ left: index * width, top: row * height, width, height });
      const title = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="384" height="320">
        <g font-family="sans-serif" fill="#534D49">
          <text x="24" y="44" font-size="24">Clawd</text>
          <text x="24" y="295" font-size="18">${labels[state]}</text>
          <text x="342" y="295" text-anchor="end" font-size="13">${index + 1}</text>
        </g></svg>`);
      const card = await sharp({ create: { width: 384, height: 320, channels: 4, background } })
        .composite([{ input: title }, { input: await image.clone().png().toBuffer(), top: 52, left: 96 }])
        .raw().toBuffer();
      cards.push({ pixels: card, delay });
      // GIF has binary transparency. Blend translucent effects on the preview background.
      const pixels = await image.raw().toBuffer();
      for (let p = 0; p < pixels.length; p += 4) {
        const alpha = pixels[p + 3] / 255;
        if (alpha === 0 || alpha === 1) continue;
        for (let c = 0; c < 3; c++) {
          pixels[p + c] = Math.round(pixels[p + c] * alpha + rgb[c] * (1 - alpha));
        }
        pixels[p + 3] = 255;
      }
      frames.push({ pixels, delay });
    }
    loops[state] = frames;
    overview.push(...cards, ...cards);
    await gif(state, frames);
  }
  await gif('all-states', overview, 384, 320);
  await gif('idle-jump-idle', [...loops.idle, ...loops.jumping, ...loops.idle]);

  const looks = [];
  for (const i of animation.look_directions_clockwise_degrees.keys()) {
    const left = (i % columns) * width;
    const top = (animation.rows.length + Math.floor(i / columns)) * height;
    const pixels = await atlas.clone().extract({ left, top, width, height }).raw().toBuffer();
    looks.push({ pixels, delay: 160 });
  }
  await gif('look-loop', looks);
  console.log('Wrote GIF previews to build/previews/');
}

preview().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
