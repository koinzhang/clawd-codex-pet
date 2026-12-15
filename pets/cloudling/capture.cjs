// Convert the supplied clawd-on-desk theme to portable still frames. Only run
// against a trusted checkout: the original SVGs contain executable JavaScript.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { sharp } = require('../../scripts/atlas.cjs');
const { selectTargets, load } = require('../../scripts/catalog.cjs');

const plan = load(selectTargets(['cloudling', 'v2'])[0]);
const { width, height } = plan.cell;

// Source times in milliseconds. Playback durations live in config/v2.json.
const clips = {
  idle: { asset: 'idle', times: [0, 1250, 2500, 3350, 3560, 3780] },
  'running-right': { asset: 'mini-crabwalk', times: [0, 140, 290, 435, 545, 725, 850, 1015] },
  waving: { asset: 'mini-peek', times: [0, 205, 440, 900] },
  jumping: { asset: 'attention', times: [80, 510, 1220, 2310, 2840], scale: 5.3, lift: [0, 8, 18, 8, 0] },
  failed: { asset: 'error', scale: 5.9, times: [0, 450, 1100, 1800, 2250, 2590, 3000, 3570] },
  waiting: { asset: 'notification', scale: 6, times: [100, 540, 895, 1100, 1470, 2040] },
  running: { asset: 'typing', times: [0, 260, 560, 1480, 2630, 2970] },
  review: { asset: 'thinking', times: [50, 510, 1500, 2560, 3530, 4780] },
};

// Drive the SVGs with their own animation callbacks, independent of CPU speed.
function clock() {
  let now = 1000, id = 0, seed = 0;
  const callbacks = new Map();
  performance.now = () => now;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  window.requestAnimationFrame = fn => { callbacks.set(++id, fn); return id; };
  window.cancelAnimationFrame = key => callbacks.delete(key);
  window.advance = ms => {
    now += ms;
    const batch = [...callbacks.values()];
    callbacks.clear();
    for (const fn of batch) fn(now);
  };
}

async function capture(page, source, state, frames, clip, output) {
  const svg = await fs.readFile(path.join(source, 'cloudling-' + clip.asset + '.svg'));
  const url = 'https://cloudling.invalid/' + state + '.svg';
  await page.route(url, route => route.fulfill({ contentType: 'image/svg+xml', body: svg }));
  const dir = path.join(plan.frameDir, state);
  let last = 0;
  for (const { name, column, offset } of frames) {
    // Start every gaze from the same neutral pose so lag never carries across angles.
    if (!column || offset) {
      await page.goto(url);
      await page.evaluate(() => {
        document.documentElement.setAttribute('width', innerWidth);
        document.documentElement.setAttribute('height', innerHeight);
        window.advance(0);
      });
      last = 0;
    }
    const time = offset ? 800 : clip.times[column];
    const lift = clip.lift?.[column] ?? 0;
    const scale = clip.scale ?? 6.5;
    const encoded = await page.evaluate(async ({ time, last, angle, lift, scale }) => {
      // The Cloudling artwork is centered at (12, 12) in source coordinates.
      const box = [12 - innerWidth / (2 * scale), 12 - (innerHeight / 2 - lift) / scale,
        innerWidth / scale, innerHeight / scale];
      document.documentElement.setAttribute('viewBox', box.join(' '));
      if (angle != null) {
        const rad = angle * Math.PI / 180;
        window.__cloudlingSetPointer({ x: 12 + 6 * Math.sin(rad), y: 12 - 6 * Math.cos(rad), inside: true });
      }
      for (let t = last; t < time; t += 10) window.advance(Math.min(10, time - t));

      // Rasterize the settled DOM instead of taking a compositor screenshot.
      // This also keeps the strip independent of the browser's repaint cadence.
      const svg = document.documentElement.cloneNode(true);
      svg.querySelectorAll('script').forEach(node => node.remove());
      const xml = new XMLSerializer().serializeToString(svg);
      const image = new Image();
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
      await image.decode();
      const canvas = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas');
      canvas.width = innerWidth * 2;
      canvas.height = innerHeight * 2;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL().split(',')[1];
    }, { time, last, angle: offset ? name : null, lift, scale });
    last = time;
    const png = Buffer.from(encoded, 'base64');
    const file = path.join(dir, String(name).padStart(2, '0') + '.png');
    output.set(file, await sharp(png).resize(width, height).png().toBuffer());
  }
  console.log(state + ': ' + frames.length);
}

async function main() {
  assert(process.argv[2], 'Usage: npm run capture:cloudling -- /path/to/clawd-on-desk');
  const source = path.resolve(process.argv[2], 'themes/cloudling/assets');
  const output = new Map();
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-gpu'] });
  try {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light' });
    await page.addInitScript(clock);
    await page.route('**/*', route => route.abort());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    for (const { state, mirror_of, angles, count } of plan.rows) {
      if (mirror_of) continue;
      const clip = angles ? { asset: 'idle' } : clips[state];
      if (!angles) assert.equal(clip.times.length, count, state);
      const frames = plan.frames.filter(f => f.source === state && !f.mirror);
      await capture(page, source, state, frames, clip, output);
      assert.deepEqual(errors, [], state + ': ' + errors.join(', '));
    }
  } finally {
    await browser.close();
  }
  // Leave the previous frames intact if any source asset fails to load or run.
  for (const [file, bytes] of output) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, bytes);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
