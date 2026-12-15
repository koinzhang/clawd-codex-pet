const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { layout } = require('./layout.cjs');

const root = path.resolve(__dirname, '..');
const versionPattern = /^v[1-9]\d*$/;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(file + ': ' + error.message, { cause: error });
  }
}

// Re-discover on each development rebuild, including newly added versions.
function discover(base = root) {
  const targets = [];
  const ids = new Map();
  const pets = path.join(base, 'pets');
  for (const entry of fs.readdirSync(pets, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const slug = entry.name;
    assert(/^[a-z][a-z0-9-]*$/.test(slug) && !versionPattern.test(slug), 'Invalid pet directory: ' + slug);
    const dir = path.join(pets, slug);
    const profile = readJson(path.join(dir, 'profile.json'));
    assert(typeof profile.name === 'string' && profile.name.trim(), slug + ': missing name');
    const versions = fs.readdirSync(path.join(dir, 'config'))
      .filter(file => file.endsWith('.json'))
      .map(file => path.basename(file, '.json'))
      .filter(version => versionPattern.test(version))
      .sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
    assert(versions.length, slug + ': no version configs');
    for (const version of versions) {
      const key = slug + '/' + version;
      const packageDir = path.join(dir, 'package', version);
      const manifest = fs.readFileSync(path.join(packageDir, 'pet.json'));
      const pet = JSON.parse(manifest);
      assert.equal('v' + pet.spriteVersionNumber, version, key + ': manifest version mismatch');
      assert.equal(pet.spritesheetPath, 'spritesheet.webp', key + ': unexpected spritesheet path');
      assert(typeof pet.id === 'string' && pet.id.trim() && pet.displayName, key + ': missing id or displayName');
      assert(!ids.has(pet.id), 'Duplicate pet ID ' + pet.id + ': ' + ids.get(pet.id) + ' and ' + key);
      ids.set(pet.id, key);
      targets.push({
        slug, version, key, profile, manifest, dir, packageDir,
        configFile: path.join(dir, 'config', version + '.json'),
        reportFile: path.join(dir, 'validation', version + '.json'),
        previewDir: path.join(base, 'previews', slug, version),
        buildDir: path.join(base, 'build', slug, version),
      });
    }
  }
  assert(targets.length, 'No pets found');
  return targets;
}

function selectTargets(args, targets = discover()) {
  if (!args.length) return targets;
  // Historical version-only commands refer to Clawd, even if another pet has that version.
  const [slug, version, ...extra] = versionPattern.test(args[0]) ? ['clawd', ...args] : args;
  const selected = targets.filter(t => t.slug === slug && (version === undefined || t.version === version));
  if (!selected.length || extra.length) {
    throw new Error('Expected [pet] [version]. Available: ' + targets.map(t => t.key).join(', '));
  }
  return selected;
}

function load(target) {
  const config = readJson(target.configFile);
  const format = config.frame_format ?? 'svg';
  assert(['svg', 'png'].includes(format), target.key + ': invalid frame format');
  const frameDir = path.join(target.dir, format, target.version);
  return { ...target, ...layout(target.version, config), frameDir, format };
}

module.exports = { root, discover, selectTargets, load };
