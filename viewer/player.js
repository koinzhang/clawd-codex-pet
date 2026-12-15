const $ = id => document.getElementById(id);
const catalog = JSON.parse($('data').textContent);
const defaults = {
  idle: ['待机', '静候时的默认动作。', 'M4 15h6l-6 6h6M11 4h9l-9 9h9'],
  running: ['工作', '任务进行中的动作。', 'M3 16v-4a9 9 0 0 1 18 0v4M3 13h4v7H5a2 2 0 0 1-2-2ZM21 13h-4v7h2a2 2 0 0 0 2-2Z'],
  waiting: ['等待', '等待输入或审批时的动作。', 'M5 3h14M5 21h14M7 3v5l5 4-5 4v5M17 3v5l-5 4 5 4v5M9 7h6'],
  review: ['查收', '任务完成后有未读结果时的动作。', 'M3 5h18v14H3ZM3 6l9 7 9-7'],
  jumping: ['跳跃', '鼠标悬停时的动作。', 'M12 21 3.5 12C-2 5 7 1 12 7c5-6 14-2 8.5 5Z'],
  waving: ['挥手', '首次唤醒宠物的欢迎通知会触发挥手。', 'M10 3l2.4 6.6L19 12l-6.6 2.4L10 21l-2.4-6.6L1 12l6.6-2.4ZM19 2v5M16.5 4.5h5'],
  failed: ['出错', '整轮任务失败并显示受阻通知时触发。', 'M12 3 2 21h20ZM12 9v5M12 17v.4'],
  move: ['跑动', '在画面内移动指针或点选方向。V2 仅左右跑动，上下移动时保留上一次的左右朝向。', 'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4'],
  look: ['视线', '移动指针或点选角度固定视线。点击播放可循环浏览 16 个方向，正上方为 0°。', 'M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
};
const arrows = ['↑ 上', '↗ 右上', '→ 右', '↘ 右下', '↓ 下', '↙ 左下', '← 左', '↖ 左上'];
const icon = d => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + d + '"/></svg>';
let actions, panels, version, action = 'running', heading = 2, lastSide = 'right';
let elapsed = 0, paused = false, speed = 1, lastTime = 0, timer;

function mark(group, value) {
  for (const el of $(group).children) el.setAttribute('aria-pressed', el.value === String(value));
}

function button(group, label, value, onClick) {
  const el = document.createElement('button');
  el.textContent = label;
  el.value = value;
  el.onclick = onClick;
  $(group).append(el);
  return el;
}

function createPanel([key, pet]) {
  const pane = $('panel').content.firstElementChild.cloneNode(true);
  const track = $('track').content.firstElementChild.cloneNode(true);
  const sprite = pane.querySelector('.sprite');
  pane.dataset.v = track.dataset.v = key;
  pane.querySelector('b').textContent = track.querySelector('b').textContent = key.toUpperCase();
  sprite.style.backgroundImage = 'url(' + pet.image + ')';
  sprite.style.backgroundSize = pet.columns * 100 + '% ' + pet.rows.length * 100 + '%';
  pane.onpointermove = event => {
    if (!['look', 'move'].includes(action)) return;
    const box = sprite.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2;
    const y = event.clientY - box.top - box.height / 2;
    if (Math.hypot(x, y) >= 6) point(direction(x, y, action === 'look' ? 16 : 8));
  };
  $('stage').append(pane);
  $('tracks').append(track);
  return { key, pet, pane, sprite, track, readout: pane.querySelector('.readout') };
}

function selectPet(slug, preferred) {
  const pet = catalog[slug];
  $('pet').value = slug;
  document.title = pet.name + ' · 动作预览';
  document.documentElement.style.setProperty('--rendering', pet.pixelated ? 'pixelated' : 'auto');
  $('stage').replaceChildren();
  $('tracks').replaceChildren();
  panels = Object.entries(pet.versions).map(createPanel);
  $('avatar').style.backgroundImage = panels[0].sprite.style.backgroundImage;
  $('avatar').style.backgroundSize = panels[0].sprite.style.backgroundSize;
  const keys = Object.keys(pet.versions);
  version = keys.includes(preferred) ? preferred : keys.length > 1 ? 'both' : keys[0];
  $('versions').hidden = keys.length === 1;
  $('versions').replaceChildren();
  for (const key of keys.length > 1 ? ['both', ...keys] : keys) {
    button('versions', key === 'both' ? '并排对比' : key.toUpperCase(), key, () => {
      version = key;
      mark('versions', version);
      layout();
      tick();
    });
  }
  mark('versions', version);
  $('actions').replaceChildren();
  actions = {};
  for (const [key, [name, hint, path]] of Object.entries(defaults)) {
    const custom = pet.actions?.[key];
    const label = custom?.label ?? name;
    actions[key] = [label, custom?.hint ?? hint];
    const el = button('actions', label, key, () => choose(key));
    el.insertAdjacentHTML('afterbegin', icon(path));
  }
  choose(action);
}

function layout() {
  for (const panel of panels) {
    const { key, pet, pane, sprite, track } = panel;
    pane.hidden = track.hidden = version !== 'both' && version !== key;
    const frames = motion(pet.rows, action, heading, lastSide);
    const state = pet.rows[frames[0].row].state;
    const label = action === 'move' ? arrows[headings.indexOf(state.slice('running-'.length))] : actions[action][0];
    pane.querySelector('span').textContent = label + ' · ' + frames.length + ' 帧';
    sprite.setAttribute('aria-label', catalog[$('pet').value].name + ' ' + key.toUpperCase() + ' ' + label);
    panel.frames = frames;
    const bar = track.querySelector('.frames');
    bar.replaceChildren();
    let start = 0;
    panel.buttons = frames.map(({ ms, angle }, i) => {
      const at = start;
      start += ms;
      const el = document.createElement('button');
      el.style.flex = String(ms);
      el.textContent = i + 1;
      el.title = key.toUpperCase() + ' · 第 ' + (i + 1) + ' 帧 · ' + (angle == null ? ms + ' ms' : angle + '°');
      el.setAttribute('aria-label', el.title);
      el.onclick = () => seek(at, true);
      bar.append(el);
      return el;
    });
    track.querySelector('output').textContent = (start / 1000).toFixed(2) + ' s';
  }
}

// Schedule the next boundary on one clock, never one interval per version.
function tick() {
  clearTimeout(timer);
  const now = performance.now();
  if (!paused) elapsed += (now - lastTime) * speed;
  lastTime = now;
  let next = Infinity;
  for (const { pet, pane, sprite, frames, readout, buttons } of panels) {
    if (pane.hidden) continue;
    const { index, frame, remaining, duration } = frameAt(frames, elapsed);
    if (!$('loop').checked && !['idle', 'move', 'look'].includes(action) && elapsed >= duration * 3) {
      return choose('idle');
    }
    const x = frame.column / (pet.columns - 1) * 100;
    const y = frame.row / (pet.rows.length - 1) * 100;
    sprite.style.backgroundPosition = x + '% ' + y + '%';
    buttons.forEach((button, i) => button.setAttribute('aria-current', i === index));
    readout.textContent = (index + 1) + ' / ' + frames.length + '  ·  ' +
      (frame.angle == null ? frame.ms + ' ms' : frame.angle + '°');
    if (action === 'look') mark('directions', index);
    next = Math.min(next, remaining);
  }
  if (!paused) timer = setTimeout(tick, Math.ceil(next / speed));
}

function seek(time, stop) {
  elapsed = time;
  paused = stop;
  lastTime = performance.now();
  $('play').innerHTML = paused ? icon('M6 3l14 9-14 9Z') + '播放' : icon('M8 4v16M16 4v16') + '暂停';
  tick();
}

function point(index) {
  if (action === 'look') return seek(index * panels[0].frames[0].ms, true);
  if (heading === index) return;
  heading = index;
  if (index !== 0 && index !== 4) lastSide = index < 4 ? 'right' : 'left';
  mark('directions', index);
  layout();
  tick();
}

function choose(key) {
  action = key;
  mark('actions', key);
  $('state').textContent = key === 'look' ? 'lookFrame' : key === 'move' ? 'running-*' : key;
  $('hint').textContent = actions[key][1];
  $('stage').classList.toggle('interactive', key === 'move' || key === 'look');
  layout();
  const labels = key === 'move' ? arrows : key === 'look' ? panels[0].frames.map(f => f.angle + '°') : [];
  $('directions').hidden = !labels.length;
  $('directions').replaceChildren();
  labels.forEach((label, i) => button('directions', label, i, () => point(i)));
  if (key === 'move') mark('directions', heading);
  seek(0, false);
}

for (const el of $('speed').children) {
  el.value = el.dataset.speed;
  el.onclick = () => {
    tick();
    speed = Number(el.value);
    mark('speed', speed);
    tick();
  };
}
$('play').onclick = () => {
  tick();
  seek(elapsed, !paused);
};
$('restart').onclick = () => seek(0, false);
$('loop').onchange = () => seek(0, false);
$('loop').title = '关闭后，除待机、跑动和视线外的动作播放三轮后回到待机';
$('size').onchange = () => $('stage').classList.toggle('compact', $('size').checked);
$('theme').onclick = () => document.documentElement.classList.toggle('dark');
for (const [slug, pet] of Object.entries(catalog)) $('pet').add(new Option(pet.name, slug));
$('pet').disabled = $('pet').options.length === 1;
$('pet').onchange = () => selectPet($('pet').value);
selectPet($('pet').value);
