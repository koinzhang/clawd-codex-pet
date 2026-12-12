const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { root, load, selectVersions } = require('./scripts/layout.cjs');
const { renderAtlas, sharp, withNeutral } = require('./scripts/atlas.cjs');
const { validate } = require('./scripts/validate.cjs');

async function build(plan) {
  const { raw, version, neutral } = plan;
  const manifest = await fs.readFile(path.join(root, 'package', version, 'pet.json'));
  const pet = JSON.parse(manifest);
  assert.equal('v' + pet.spriteVersionNumber, version, 'Manifest version mismatch');
  assert.equal(pet.spritesheetPath, 'spritesheet.webp');
  const base = await renderAtlas(plan);
  const distribution = withNeutral(plan, base);
  const local = neutral.include_in_local ? distribution : base;
  const webp = pixels => sharp(pixels, { raw }).webp({ lossless: true, effort: 6 }).toBuffer();
  const [png, codex] = await Promise.all([sharp(local, { raw }).png().toBuffer(), webp(local)]);
  const website = local === distribution ? codex : await webp(distribution);
  const report = await validate(plan, { png, codex, website });
  return { png, codex, website, report, manifest };
}

async function writeVersion(version, sync) {
  const { png, codex, website, report, manifest } = await build(load(version));
  const out = path.join(root, 'build', version);
  await fs.mkdir(path.join(out, 'codex'), { recursive: true });
  const validation = JSON.stringify(report, null, 2) + '\n';
  const files = {
    'spritesheet.png': png,
    'spritesheet.webp': website,
    'pet.json': manifest,
    'codex/spritesheet.webp': codex,
    'codex/pet.json': manifest,
    'validation.json': validation,
  };
  for (const [file, data] of Object.entries(files)) {
    await fs.writeFile(path.join(out, file), data);
  }
  console.log(version + ': validated ' + report.animation_cells + ' frames. Local package: build/' + version + '/codex/');
  if (sync) {
    await fs.mkdir(path.join(root, 'previews', version), { recursive: true });
    await fs.writeFile(path.join(root, 'previews', version, 'spritesheet.png'), png);
    await fs.writeFile(path.join(root, 'package', version, 'spritesheet.webp'), website);
    await fs.writeFile(path.join(root, 'validation', version + '.json'), validation);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const sync = args[0] === '--sync';
  for (const version of selectVersions(sync ? args.slice(1) : args)) await writeVersion(version, sync);
  if (sync) await require('./scripts/viewer.cjs').writeViewer(true);
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { build };
