// Loaded only by npm run dev. Restore the comparison after a successful rebuild.
const revision = Number(document.currentScript.dataset.revision);
const saved = history.state;
if (saved && revision) {
  history.replaceState(null, '');
  ({ version, heading, lastSide, speed } = saved);
  mark('versions', version);
  mark('speed', speed);
  $('loop').checked = saved.loop;
  $('size').checked = saved.compact;
  $('size').onchange();
  document.documentElement.classList.toggle('dark', saved.dark);
  choose(saved.action);
  seek(saved.elapsed, saved.paused);
}

const stream = new EventSource('/events');
stream.onmessage = event => {
  const message = JSON.parse(event.data);
  const warning = document.getElementById('error');
  warning.hidden = !message.error;
  warning.textContent = message.error || '';
  if (message.revision === revision) return;
  if (revision) {
    history.replaceState({
      version, action, heading, lastSide, elapsed, paused, speed,
      loop: $('loop').checked, compact: $('size').checked,
      dark: document.documentElement.classList.contains('dark'),
    }, '');
  }
  location.reload();
};
