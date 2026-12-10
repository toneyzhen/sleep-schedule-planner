// Presentation and local storage. Schedule calculations live in plan.js.
const RESEARCH = 'https://toneyzhen.github.io/health-optimizer/sleep.html#';
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = m => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dur = m => [Math.floor(m / 60) && `${Math.floor(m / 60)} h`, (m % 60 || m < 60) && `${m % 60} min`].filter(Boolean).join(' ');
const pad = n => String(n).padStart(2, '0');
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateText = (iso, options = { weekday: 'short', month: 'short', day: 'numeric' }) =>
  new Date(iso + 'T12:00:00').toLocaleDateString([], options);
const minutesOf = input => Math.round(input.valueAsNumber / 60000);
const clockNow = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
function readJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

for (const h of BED_OPTIONS) $('inbed').add(new Option(`${h} hours`, h, false, h === 8));
const savedPlan = readJSON('sleep-plan', {});
const hasSavedPlan = savedPlan && typeof savedPlan.wake === 'string'
  && /^([01]\d|2[0-3]):[0-5]\d$/.test(savedPlan.wake) && BED_OPTIONS.includes(Number(savedPlan.inbed));
if (hasSavedPlan) { $('wake').value = savedPlan.wake; $('inbed').value = savedPlan.inbed; }
$('sleep-settings').open = !hasSavedPlan;
$('settings-label').textContent = hasSavedPlan ? 'Edit sleep times' : 'Set your sleep times';

function current() {
  const wake = minutesOf($('wake')), hours = Number($('inbed').value);
  return Number.isFinite(wake) && BED_OPTIONS.includes(hours) ? plan(wake, hours) : null;
}
function timeHTML(m) {
  const parts = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' })
    .formatToParts(new Date(2000, 0, 1, Math.floor(m / 60), m % 60));
  return esc(parts.filter(p => p.type !== 'dayPeriod').map(p => p.value).join('').trim())
    + (parts.some(p => p.type === 'dayPeriod') ? ` <small>${esc(parts.find(p => p.type === 'dayPeriod').value)}</small>` : '');
}
function renderDate() {
  $('today-label').textContent = new Date().toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}
function windowDates(p) {
  const d = new Date(); d.setHours(0, p.wake, 0, 0);
  if (clockNow() < p.wake) d.setDate(d.getDate() - 1);
  const bed = new Date(d); bed.setMinutes(bed.getMinutes() + wrap(p.bed - p.wake));
  const wake = new Date(d); wake.setDate(wake.getDate() + 1);
  $('bed-date').textContent = dateText(today(bed)); $('wake-date').textContent = dateText(today(wake));
}
let timelineSteps = [], lastTimelineWidth = 0;
const CARD_HEIGHT = 80, CARD_ROW_GAP = 10, CARDS_TOP = 116, TRACK_Y = 82;
const CARD_TITLES = {
  daylight: 'Wake & daylight', preworkout: 'High-dose caffeine', midday: 'Outdoor break',
  coffee: 'Last coffee', meal: 'Last meal', dim: 'Dim lights', bedroom: 'Bedroom ready', bed: 'Bedtime',
};

function layoutDayCards() {
  const p = current(), host = $('day-timeline'), width = host.clientWidth;
  if (!p || !width || !timelineSteps.length) return;
  lastTimelineWidth = width;
  const cardWidth = Math.min(144, Math.max(112, Math.floor(width * .145)));
  const layout = layoutTimeline(timelineSteps, width, cardWidth, 10);
  const height = CARDS_TOP + layout.lanes * (CARD_HEIGHT + CARD_ROW_GAP) - CARD_ROW_GAP;
  host.style.height = `${height}px`;
  $('timeline-connectors').setAttribute('viewBox', `0 0 ${width} ${height}`);
  $('timeline-connectors').innerHTML = layout.cards.map(c => {
    const row = $('moment-' + c.key), top = CARDS_TOP + c.lane * (CARD_HEIGHT + CARD_ROW_GAP);
    Object.assign(row.style, { left: `${c.left}px`, top: `${top}px`, width: `${c.width}px`, height: `${CARD_HEIGHT}px` });
    row.style.setProperty('--pin', `${c.anchor - c.left}px`);
    return `<path data-connector="${c.key}" d="M ${c.anchor} ${TRACK_Y + 6} V ${top}"/>`;
  }).join('');
  updateNow(p);
}
function renderTimeline(p) {
  const model = dayTimeline(p, clockNow());
  timelineSteps = model.steps;
  $('timeline-wake').textContent = fmt(p.wake);
  $('timeline-bed').textContent = fmt(p.bed);
  $('timeline-cards').innerHTML = timelineSteps.map(s => `<li class="timeline-item" id="moment-${s.key}" data-key="${s.key}" data-phase="${s.phase}">
    <button class="timeline-card" type="button" data-step="${s.key}" aria-haspopup="dialog" aria-label="${esc(s.title)}, ${s.prefix}${esc(fmt(s.time))}. View guidance">
      <span class="card-time">${s.kind === 'Flexible' ? '~ ' : s.prefix}${esc(fmt(s.time))}</span>
      <strong class="card-title">${CARD_TITLES[s.key]}</strong><span class="card-state"></span>
    </button></li>`).join('');
  $('timeline-dots').innerHTML = groupSchedule(p).map(g => `<span class="timeline-dot" data-dot-time="${g.time}" style="left:${wrap(g.time - p.wake) / model.duration * 100}%">${g.steps.length > 1 ? `<span>${g.steps.length}</span>` : ''}</span>`).join('');
  layoutDayCards();
}
function highlightStep(key) {
  for (const path of $('timeline-connectors').querySelectorAll('path')) path.classList.toggle('is-focused', path.dataset.connector === key);
  for (const row of $('timeline-cards').children) row.classList.toggle('is-focused', row.dataset.key === key);
}
function openStep(keys) {
  const p = current(); if (!p) return;
  const selected = schedule(p).filter(s => keys.includes(s.key)); if (!selected.length) return;
  $('step-dialog-title').textContent = selected.length === 1 ? selected[0].title : `At ${fmt(selected[0].time)} · ${selected.length} steps`;
  $('step-details').innerHTML = selected.map(s => `<section class="step-detail">${selected.length > 1 ? `<h3>${esc(s.title)}</h3>` : ''}
    <p class="step-meta">${s.prefix}${esc(fmt(s.time))} · ${s.kind === 'Flexible' ? 'Flexible time' : s.kind}</p>
    <p>${esc(s.text)}</p><p class="basis">${esc(s.basis)}</p>
    <a class="source-link" href="${RESEARCH}${s.anchor}" target="_blank" rel="noopener">Guidance & source ↗<span class="sr-only"> (opens in a new tab)</span></a></section>`).join('');
  $('step-dialog').showModal();
}
const stepDialog = $('step-dialog');
$('close-step').addEventListener('click', () => stepDialog.close());
const outsideDialog = event => {
  const rect = stepDialog.getBoundingClientRect();
  return event.clientX < rect.left || event.clientX > rect.right
    || event.clientY < rect.top || event.clientY > rect.bottom;
};
let startedOnBackdrop = false;
// Dismiss only when the gesture starts and ends outside the popup.
stepDialog.addEventListener('pointerdown', event => {
  startedOnBackdrop = event.isPrimary && outsideDialog(event);
});
stepDialog.addEventListener('click', event => {
  if (startedOnBackdrop && outsideDialog(event)) stepDialog.close();
  startedOnBackdrop = false;
});
stepDialog.addEventListener('pointercancel', () => { startedOnBackdrop = false; });
stepDialog.addEventListener('close', () => { startedOnBackdrop = false; });
$('timeline-cards').addEventListener('click', e => {
  const card = e.target.closest('[data-step]'); if (card) openStep([card.dataset.step]);
});
$('timeline-cards').addEventListener('focusin', e => highlightStep(e.target.closest('[data-step]')?.dataset.step));
$('timeline-cards').addEventListener('focusout', () => highlightStep(null));
$('timeline-cards').addEventListener('pointerover', e => {
  if (e.pointerType === 'mouse') highlightStep(e.target.closest('[data-step]')?.dataset.step);
});
$('timeline-cards').addEventListener('pointerleave', () => highlightStep(document.activeElement.dataset.step));
$('timeline-cards').addEventListener('keydown', e => {
  const card = e.target.closest('[data-step]');
  if (!card || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const cards = [...$('timeline-cards').querySelectorAll('button')], index = cards.indexOf(card);
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? cards.length - 1 : Math.max(0, Math.min(cards.length - 1, index + (e.key === 'ArrowRight' ? 1 : -1)));
  cards[next].focus();
});
$('next-step').addEventListener('click', () => {
  const p = current(); if (p) openStep(dayState(p, clockNow()).next.steps.map(s => s.key));
});

function updateNow(p) {
  const now = clockNow(), state = dayState(p, now), model = dayTimeline(p, now);
  const width = $('day-timeline').clientWidth || lastTimelineWidth;
  windowDates(p);
  const percentage = model.progress * 100;
  $('timeline-progress').style.width = $('timeline-now').style.left = `${percentage}%`;
  $('timeline-now-label').textContent = state.resting ? 'After bedtime' : `Now ${fmt(now)}`;
  const labelWidth = $('timeline-now-label').offsetWidth || 120;
  $('timeline-now-label').style.left = `${Math.max(0, Math.min(width - labelWidth, model.progress * width - labelWidth / 2)) - model.progress * width}px`;
  $('timeline-status').textContent = state.resting
    ? `Now ${fmt(now)} · Planned rest window. The waking day ends at ${fmt(p.bed)}.`
    : `Now ${fmt(now)}`;
  const nextLabel = state.resting ? 'Next wake' : state.until ? 'Up next' : 'Now';
  $('next-step').textContent = `${nextLabel}: ${state.next.steps.map(s => CARD_TITLES[s.key]).join(' + ')} · ${fmt(state.next.time)}${state.until ? ` (in ${dur(state.until)})` : ''}`;
  const progress = $('timeline-track');
  progress.setAttribute('aria-valuemax', model.duration);
  progress.setAttribute('aria-valuenow', Math.min(model.duration, model.elapsed));
  progress.setAttribute('aria-valuetext', `${$('timeline-status').textContent} ${$('next-step').textContent}`);
  const nextKeys = new Set(state.next.steps.map(s => s.key));
  for (const row of $('timeline-cards').children) {
    const s = timelineSteps.find(s => s.key === row.dataset.key), next = nextKeys.has(s.key);
    row.classList.toggle('is-next', next);
    row.classList.toggle('is-past', !next && (state.resting || wrap(s.time - p.wake) < state.elapsed));
    const card = row.querySelector('button');
    if (next) card.setAttribute('aria-current', 'step'); else card.removeAttribute('aria-current');
    row.querySelector('.card-state').textContent = next ? (state.resting ? 'Next wake' : state.until ? 'Up next' : 'Now') : '';
  }
  for (const dot of $('timeline-dots').children) dot.classList.toggle('is-next', Number(dot.dataset.dotTime) === state.next.time);
  for (const line of $('timeline-connectors').children) line.classList.toggle('is-next', nextKeys.has(line.dataset.connector));
}
function render() {
  const p = current();
  $('plan-error').hidden = !!p;
  $('timeline').hidden = !p;
  if (p) {
    writeJSON('sleep-plan', { wake: $('wake').value, inbed: $('inbed').value });
    $('bed-time').innerHTML = timeHTML(p.bed); $('wake-time').innerHTML = timeHTML(p.wake);
    renderTimeline(p);
  } else {
    $('bed-time').textContent = $('wake-time').textContent = '—';
    $('bed-date').textContent = $('wake-date').textContent = '';
    timelineSteps = []; $('timeline-cards').innerHTML = '';
  }
}
function changePlan() {
  render(); const p = current();
  $('plan-status').textContent = p ? `Plan updated. Your timeline runs from ${fmt(p.wake)} to ${fmt(p.bed)}.` : '';
}
$('form').addEventListener('submit', e => e.preventDefault());
$('wake').addEventListener('input', changePlan);
$('inbed').addEventListener('change', changePlan);

function navigate() {
  const hash = location.hash;
  if (hash === '#form') { $('sleep-settings').open = true; $('wake').focus(); }
  else if (hash.startsWith('#moment-')) {
    const row = document.getElementById(hash.slice(1));
    if (row) { row.scrollIntoView({ block: 'center' }); row.querySelector('button').focus({ preventScroll: true }); openStep([row.dataset.key]); }
  }
}
addEventListener('hashchange', navigate);
let resizeFrame;
addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(layoutDayCards);
});
function tick() {
  renderDate();
  const p = current(); if (p) updateNow(p);
}
new ResizeObserver(() => {
  const width = $('day-timeline').clientWidth;
  if (width && width !== lastTimelineWidth) layoutDayCards();
}).observe($('day-timeline'));
setInterval(tick, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
$('page-title').innerHTML = hasSavedPlan ? 'Daily plan' : 'Make room for <em>rest.</em>';
renderDate(); render(); navigate();
