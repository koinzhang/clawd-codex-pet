const fs = require('node:fs/promises');
const path = require('node:path');
const { load, selectTargets } = require('./scripts/catalog.cjs');
const { renderAtlas, sharp, withNeutral } = require('./scripts/atlas.cjs');
const { validate } = require('./scripts/validate.cjs');

async function build(plan) {
  const { raw, neutral, manifest } = plan;
  const base = await renderAtlas(plan);
  const distribution = withNeutral(plan, base);
  const local = neutral.include_in_local ? distribution : base;
  // Keep RGB values under zero alpha for byte-for-byte comparison with decoded PNG.
  const webp = pixels => sharp(pixels, { raw }).webp({ lossless: true, exact: true, effort: 6 }).toBuffer();
  const [png, codex] = await Promise.all([sharp(local, { raw }).png().toBuffer(), webp(local)]);
  const website = local === distribution ? codex : await webp(distribution);
  const report = await validate(plan, { png, codex, website });
  return { png, codex, website, report, manifest };
}

async function writeTarget(target, sync = false) {
  const { key, buildDir: out, previewDir, reportFile, packageDir } = target;
  const { png, codex, website, report, manifest } = await build(load(target));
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
  console.log(key + ': validated ' + report.animation_cells + ' frames. Local package: build/' + key + '/codex/');
  if (sync) {
    await fs.mkdir(previewDir, { recursive: true });
    await fs.mkdir(path.dirname(reportFile), { recursive: true });
    await fs.writeFile(path.join(previewDir, 'spritesheet.png'), png);
    await fs.writeFile(path.join(packageDir, 'spritesheet.webp'), website);
    await fs.writeFile(reportFile, validation);
  }
}

async function main() {
  const args = process.argv.slice(2);
  const sync = args[0] === '--sync';
  for (const target of selectTargets(sync ? args.slice(1) : args)) await writeTarget(target, sync);
  if (sync) await require('./scripts/viewer.cjs').writeViewer(true);
}

if (require.main === module) {
  main().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = { build, writeTarget };
