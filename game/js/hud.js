// The parchment HUD in the side panel and the overlay screens (title,
// level complete, lantern died, dawn reached). DOM, not canvas, so the
// numbers stay crisp in screenshots: a run that is timed and counted.

export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

const el = (id) => document.getElementById(id);

export function updateHud(state) {
  el('level-name').textContent = `Level ${state.levelIndex + 1} · ${state.level.name}`;
  el('level-of').textContent = `${state.levelIndex + 1} / ${state.levelCount}`;
  el('stat-time').textContent = formatClock(state.elapsed);
  el('stat-steps').textContent = String(state.steps);
  el('stat-par').textContent = formatClock(state.level.parSeconds);
  const share = Math.max(0, Math.min(1, state.oil / state.oilMax));
  const fill = el('oil-fill');
  fill.style.width = `${share * 100}%`;
  fill.classList.toggle('low', share < 0.28);
  el('oil-secs').textContent = `${Math.ceil(state.oil)}s`;
  el('kit-keys-n').textContent = String(state.keys);
  el('kit-compass-n').textContent = String(state.compassCharges);
  el('kit-thread-state').textContent = state.threadOn ? 'on' : 'off';
}

let messageTimer = null;
export function showMessage(text, sticky = false) {
  const node = el('message');
  node.textContent = text;
  if (messageTimer) clearTimeout(messageTimer);
  if (!sticky && text) {
    messageTimer = setTimeout(() => { node.textContent = ''; }, 4200);
  }
}

export function hideScreen() {
  const screen = el('screen');
  screen.classList.add('hidden');
  screen.innerHTML = '';
}

function showCard(html, onButton) {
  const screen = el('screen');
  screen.innerHTML = `<div class="card">${html}</div>`;
  screen.classList.remove('hidden');
  const button = screen.querySelector('.big-btn');
  if (button && onButton) button.addEventListener('click', onButton);
  return button;
}

export function showTitleScreen(onStart) {
  showCard(`
    <div class="eyebrow">A maze of hedges &amp; lamplight</div>
    <h2>Lantern Cartographer</h2>
    <p class="lede">Six hedge gardens, one lantern, and a blank chart.
      Walk the dark, <b>ink the map as you go</b>, and reach the golden gate
      before your oil runs dry — every wrong turn burns light.</p>
    <div class="howto">
      <div><b>Walk</b>WASD, arrows, or click a corridor to stroll there.</div>
      <div><b>Tools</b>Space spends a compass pulse; T toggles your golden thread.</div>
      <div><b>Survive</b>Oil flasks refill the lantern. Thorns and locked gates do not care.</div>
    </div>
    <button class="big-btn" type="button">Light the lantern</button>
    <p class="fineprint">Keyboard &amp; mouse · sound on for gravel and brass</p>
  `, onStart);
}

export function starsForTime(elapsed, parSeconds) {
  if (elapsed <= parSeconds) return 3;
  if (elapsed <= parSeconds * 1.7) return 2;
  return 1;
}

function starRow(stars) {
  let html = '';
  for (let i = 0; i < 3; i++) {
    html += i < stars ? '★' : '<span class="dim">★</span>';
  }
  return `<div class="stars">${html}</div>`;
}

export function showLevelComplete(state, stars, onNext) {
  const last = state.levelIndex + 1 >= state.levelCount;
  showCard(`
    <div class="eyebrow">${state.level.name} — charted</div>
    <h2>${last ? 'Dawn, at last' : 'Through the gate!'}</h2>
    ${starRow(stars)}
    <div class="result-grid">
      <div><span>Time</span><b>${formatClock(state.elapsed)}</b></div>
      <div><span>Steps</span><b>${state.steps}</b></div>
      <div><span>Oil left</span><b>${Math.ceil(state.oil)}s</b></div>
      <div><span>Charted</span><b>${state.chartedShare}%</b></div>
    </div>
    <button class="big-btn" type="button">${last ? 'Walk the gardens again' : 'Next garden'}</button>
    <p class="fineprint">${last
      ? 'Every hedge inked. The labyrinth keeps your chart.'
      : `Par for three stars was ${formatClock(state.level.parSeconds)}.`}</p>
  `, onNext);
}

export function showLanternDied(state, onRetry) {
  showCard(`
    <div class="eyebrow">${state.level.name}</div>
    <h2>The lantern died</h2>
    <p class="lede">Darkness takes the hedge, and the chart goes unfinished —
      <b>${state.chartedShare}% inked</b> in ${formatClock(state.elapsed)} and ${state.steps} steps.
      Oil flasks and shorter wrong turns next time.</p>
    <button class="big-btn" type="button">Relight &amp; retry</button>
    <p class="fineprint">Your chart of this garden is kept in memory — the hedges do not move.</p>
  `, onRetry);
}
