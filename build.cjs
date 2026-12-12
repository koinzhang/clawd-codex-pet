const fs = require('node:fs/promises');
const path = require('node:path');
const { raw, renderAtlas, root, sharp, websiteAtlas } = require('./scripts/atlas.cjs');
const { validate } = require('./scripts/validate.cjs');

async function build() {
  const atlas = await renderAtlas();
  const webp = pixels => sharp(pixels, { raw }).webp({ lossless: true, effort: 6 }).toBuffer();
  const [png, codex, website] = await Promise.all([
    sharp(atlas, { raw }).png().toBuffer(),
    webp(atlas),
    webp(websiteAtlas(atlas)),
  ]);
  const report = await validate({ png, codex, website });
  return { png, codex, website, report };
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 1 || args[0] !== '--sync')) {
    throw new Error('Usage: node build.cjs [--sync]');
  }
  const { png, codex, website, report } = await build();
  const manifest = await fs.readFile(path.join(root, 'package/pet.json'));
  const out = path.join(root, 'build');
  const local = path.join(out, 'codex');
  await fs.mkdir(local, { recursive: true });
  const files = {
    'spritesheet.png': png,
    'spritesheet.webp': website,
    'pet.json': manifest,
    'codex/spritesheet.webp': codex,
    'codex/pet.json': manifest,
    'validation.json': JSON.stringify(report, null, 2) + '\n',
  };
  for (const [file, data] of Object.entries(files)) {
    await fs.writeFile(path.join(out, file), data);
  }
  console.log('Validated ' + report.animation_cells + ' frames. Local Codex package: build/codex/');
  if (args.includes('--sync')) {
    for (const file of ['spritesheet.png', 'validation.json', 'package/spritesheet.webp']) {
      await fs.writeFile(path.join(root, file), files[path.basename(file)]);
    }
    console.log('Updated tracked atlases and validation.json.');
  }
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { build };
