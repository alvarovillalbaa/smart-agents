import { watchCounts } from './client.mjs';
const field = id => document.getElementById(id);
let read, timer;
function stop(message) {
  clearTimeout(timer);
  read = null;
  field('key').value = '';
  field('setup').hidden = false;
  field('board').hidden = true;
  field('summary').textContent = message;
  field('detail').textContent = 'Only counts appear on this screen. The token stays in memory.';
  field('connect').focus();
}
async function update(snapshot, sample) {
  try {
    const counts = await snapshot();
    if (read !== snapshot) return;
    for (const key of ['running', 'waiting', 'completed', 'failed', 'cancelled']) field(key).textContent = counts[key];
    field('summary').textContent = counts.finished ? counts.finished + ' newly finished' : 'Agent activity';
    field('detail').textContent = (sample ? 'Sample data · ' : 'All runs · ') + 'Updated ' + new Date().toLocaleTimeString();
  } catch (error) {
    if (read !== snapshot) return;
    if (error.revoked) return stop('Check display access');
    field('summary').textContent = 'Offline · counts may be stale';
  }
  timer = setTimeout(() => update(snapshot, sample), sample ? 5000 : 30000);
}
function start(sample) {
  let tick = 0;
  try {
    read = sample ? () => {
      const finished = tick++ % 4;
      return { running: 3 - finished, waiting: 1, completed: 8 + finished, failed: 1, cancelled: 0, finished: finished ? 1 : 0 };
    } : watchCounts(location.origin, field('key').value);
  } catch { stop('Check the HTTPS hub and display token'); return; }
  field('key').value = '';
  field('setup').hidden = true;
  field('board').hidden = false;
  for (const key of ['running', 'waiting', 'completed', 'failed', 'cancelled']) field(key).textContent = '–';
  field('summary').textContent = 'Connecting…';
  field('detail').textContent = sample ? 'Sample data' : 'Waiting for first snapshot';
  field('disconnect').focus();
  update(read, sample);
}
field('connect').onclick = () => start(false);
field('demo').onclick = () => start(true);
field('disconnect').onclick = () => stop('Disconnected');
document.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
  if (event.target === field('key') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  const items = field('board').hidden ? [field('key'), field('connect'), field('demo')] : [field('disconnect')];
  const step = ['ArrowUp', 'ArrowLeft'].includes(event.key) ? -1 : 1;
  items[(items.indexOf(document.activeElement) + items.length + step) % items.length].focus();
});
window.addEventListener('pagehide', () => stop('Disconnected'));
field('connect').focus();
