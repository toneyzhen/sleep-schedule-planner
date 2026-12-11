// Presentation and local storage. Schedule calculations live in plan.js.
const RESEARCH = 'https://toneyzhen.github.io/health-optimizer/sleep.html#';
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = m => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const nextDaySuffix = (time, start) => time < start ? ' · next day' : '';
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
const form = $('form'), timeInput = $('plan-time');
const savedPlan = readJSON('sleep-plan', {});
const savedTime = savedPlan.time ?? savedPlan.wake;
const hasSavedPlan = typeof savedTime === 'string'
  && /^([01]\d|2[0-3]):[0-5]\d$/.test(savedTime) && BED_OPTIONS.includes(Number(savedPlan.inbed));
let anchor = hasSavedPlan && savedPlan.anchor === 'bed' ? 'bed' : 'wake';
if (hasSavedPlan) {
  timeInput.value = savedTime;
  $('inbed').value = savedPlan.inbed;
}
form.elements.anchor.value = anchor;
updateTimeLabel();
$('sleep-settings').open = !hasSavedPlan;
$('settings-label').textContent = hasSavedPlan ? 'Edit times' : 'Set times';

function updateTimeLabel() {
  $('plan-time-label').textContent = anchor === 'bed' ? 'Go to bed at' : 'Wake up at';
}
function current() {
  const time = minutesOf(timeInput), hours = Number($('inbed').value);
  if (!Number.isFinite(time) || !BED_OPTIONS.includes(hours)) return null;
  return anchor === 'bed' ? planFromBedtime(time, hours) : plan(time, hours);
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
  const relativeDate = date => {
    const iso = today(date), currentDate = new Date();
    if (iso === today()) return date === bed && date.getHours() >= 18 ? 'Tonight' : 'Today';
    currentDate.setDate(currentDate.getDate() + 1);
    if (iso === today(currentDate)) return 'Tomorrow';
    currentDate.setDate(currentDate.getDate() - 2);
    if (iso === today(currentDate)) return date === bed && date.getHours() >= 18 ? 'Last night' : 'Yesterday';
    return dateText(iso);
  };
  for (const [id, date] of [['bed-date', bed], ['wake-date', wake]]) {
    $(id).textContent = relativeDate(date);
    $(id).title = dateText(today(date), { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }
}
let timelineSteps = [], lastTimelineWidth = 0;
const CARD_TITLES = {
  daylight: 'Wake & find daylight', preworkout: 'Stop high-dose caffeine', midday: 'Step outside',
  coffee: 'Finish coffee', meal: 'Finish your meal', dim: 'Dim the lights', bedroom: 'Prepare your bedroom', bed: 'Head to bed',
};

function layoutDayCards() {
  const p = current(), width = $('timeline-rail').clientWidth;
  if (!p || !width || !timelineSteps.length) return;
  lastTimelineWidth = width;
  const duration = wrap(p.bed - p.wake);
  const markers = groupSchedule(p).map(g => ({
    id: g.id, at: wrap(g.time - p.wake) / duration,
    label: g.steps.map(s => timelineSteps.findIndex(step => step.key === s.key) + 1).join('+'),
  }));
  const layout = layoutTimelineMarkers(markers, width);
  $('timeline-connectors').setAttribute('viewBox', `0 0 ${width} 128`);
  $('timeline-connectors').innerHTML = layout.map(m => `<path data-connector="${m.id}" d="M ${m.anchor} 72 V 80 L ${m.left + m.width / 2} 94"/>`).join('');
  $('timeline-markers').innerHTML = layout.map(m => `<span class="timeline-marker" data-marker="${m.id}" style="left:${m.left}px;width:${m.width}px">${m.label}</span>`).join('');
  updateNow(p);
  highlightStep(document.activeElement.dataset.step);
}
function renderTimeline(p) {
  const model = dayTimeline(p, clockNow());
  timelineSteps = model.steps;
  $('timeline-wake').textContent = fmt(p.wake);
  $('timeline-bed').textContent = fmt(p.bed) + nextDaySuffix(p.bed, p.wake);
  $('timeline-cards').innerHTML = timelineSteps.map((s, index) => `<li class="timeline-item" id="moment-${s.key}" data-key="${s.key}" data-phase="${s.phase}">
    <button class="timeline-card" type="button" data-step="${s.key}" aria-haspopup="dialog" aria-label="${esc(s.title)}, ${s.prefix}${esc(fmt(s.time))}${nextDaySuffix(s.time, p.wake)}. View guidance">
      <span class="card-number" aria-hidden="true">${index + 1}</span><span class="card-copy"><span class="card-time"><span>${s.kind === 'Flexible' ? '~ ' : s.prefix}${esc(fmt(s.time))}</span>${s.time < p.wake ? '<span>next day</span>' : ''}</span>
      <strong class="card-title">${CARD_TITLES[s.key]}</strong></span><span class="card-arrow" aria-hidden="true">&#8594;</span>
    </button></li>`).join('');
  $('timeline-dots').innerHTML = groupSchedule(p).map(g => `<span class="timeline-dot" data-dot-time="${g.time}" style="left:${wrap(g.time - p.wake) / model.duration * 100}%"></span>`).join('');
  layoutDayCards();
}
function highlightStep(key) {
  const p = current();
  const group = p ? groupSchedule(p).find(g => g.steps.some(s => s.key === key)) : null;
  const markerKey = group?.id;
  for (const path of $('timeline-connectors').children) path.classList.toggle('is-focused', path.dataset.connector === markerKey);
  for (const marker of $('timeline-markers').children) marker.classList.toggle('is-focused', marker.dataset.marker === markerKey);
  for (const dot of $('timeline-dots').children) dot.classList.toggle('is-focused', !!group && Number(dot.dataset.dotTime) === group.time);
  for (const row of $('timeline-cards').children) row.classList.toggle('is-focused', row.dataset.key === key);
}
function openStep(keys, start) {
  const p = current(); if (!p) return;
  const selected = schedule(p).filter(s => keys.includes(s.key)); if (!selected.length) return;
  const from = start ?? p.wake;
  $('step-dialog-title').textContent = selected.length === 1 ? selected[0].title : `At ${fmt(selected[0].time)} · ${selected.length} steps`;
  $('step-details').innerHTML = selected.map(s => `<section class="step-detail">${selected.length > 1 ? `<h3>${esc(s.title)}</h3>` : ''}
    <p class="step-meta">${s.prefix}${esc(fmt(s.time))}${nextDaySuffix(s.time, from)} · ${s.kind === 'Flexible' ? 'Flexible time' : s.kind === 'Estimate' ? 'Estimated cutoff' : s.kind === 'Anchor' ? 'Your schedule' : 'Evening guidance'}</p>
    <p class="step-instruction">${esc(s.text)}</p><details class="timing-note"><summary>About this timing<span class="chevron" aria-hidden="true"></span></summary><p class="basis">${esc(s.basis)}</p></details>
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
  if (!card || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  const cards = [...$('timeline-cards').querySelectorAll('button')], index = cards.indexOf(card);
  const columns = getComputedStyle($('timeline-cards')).gridTemplateColumns.split(' ').length;
  const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[e.key];
  const next = e.key === 'Home' ? 0 : e.key === 'End' ? cards.length - 1 : Math.max(0, Math.min(cards.length - 1, index + delta));
  cards[next].focus();
});
$('next-step').addEventListener('click', () => {
  const p = current(), now = clockNow();
  if (p) openStep(dayState(p, now).next.steps.map(s => s.key), now);
});

function updateNow(p) {
  const now = clockNow(), state = dayState(p, now), model = dayTimeline(p, now);
  const width = $('day-timeline').clientWidth || lastTimelineWidth;
  windowDates(p);
  const percentage = model.progress * 100;
  $('timeline-progress').style.width = $('timeline-now').style.left = `${percentage}%`;
  $('timeline-now-label').textContent = state.resting ? `Rest window ${fmt(now)}` : `Now ${fmt(now)}`;
  const labelWidth = $('timeline-now-label').offsetWidth || 120;
  $('timeline-now-label').style.left = `${Math.max(0, Math.min(width - labelWidth, model.progress * width - labelWidth / 2)) - model.progress * width}px`;
  $('timeline-status').textContent = state.resting
    ? `Now ${fmt(now)} · Planned rest window. The waking day ends at ${fmt(p.bed)}.`
    : `Now ${fmt(now)}`;
  $('next-label').textContent = state.resting ? 'Planned rest / Next wake' : state.until ? 'Up next' : 'Now';
  $('next-title').textContent = state.next.steps.length > 1
    ? 'Finish your meal & dim the lights' : CARD_TITLES[state.next.steps[0].key];
  $('next-time').textContent = fmt(state.next.time) + nextDaySuffix(state.next.time, now);
  $('next-countdown').textContent = state.until ? `in ${dur(state.until)}` : 'Right now';
  const nextDescription = `${$('next-label').textContent}. ${$('next-title').textContent}, ${$('next-time').textContent}, ${$('next-countdown').textContent}.`;
  $('next-step').setAttribute('aria-label', `${nextDescription} View guidance`);
  const progress = $('timeline-track');
  progress.setAttribute('aria-valuemax', model.duration);
  progress.setAttribute('aria-valuenow', Math.min(model.duration, model.elapsed));
  progress.setAttribute('aria-valuetext', `${$('timeline-status').textContent}. ${nextDescription}`);
  const nextKeys = new Set(state.next.steps.map(s => s.key));
  for (const row of $('timeline-cards').children) {
    const s = timelineSteps.find(s => s.key === row.dataset.key), next = nextKeys.has(s.key);
    row.classList.toggle('is-next', next);
    row.classList.toggle('is-past', !next && (state.resting || wrap(s.time - p.wake) < state.elapsed));
    const card = row.querySelector('button');
    if (next) card.setAttribute('aria-current', 'step'); else card.removeAttribute('aria-current');
  }
  for (const dot of $('timeline-dots').children) dot.classList.toggle('is-next', Number(dot.dataset.dotTime) === state.next.time);
  for (const line of $('timeline-connectors').children) line.classList.toggle('is-next', line.dataset.connector === state.next.id);
  for (const marker of $('timeline-markers').children) marker.classList.toggle('is-next', marker.dataset.marker === state.next.id);
}
function render() {
  const p = current();
  $('plan-error').hidden = !!p;
  $('timeline').hidden = !p;
  if (p) {
    writeJSON('sleep-plan', { anchor, time: timeInput.value, inbed: $('inbed').value });
    $('bed-time').innerHTML = timeHTML(p.bed); $('wake-time').innerHTML = timeHTML(p.wake);
    renderTimeline(p);
  } else {
    $('bed-time').textContent = $('wake-time').textContent = '—';
    $('bed-date').textContent = $('wake-date').textContent = '';
    $('bed-date').removeAttribute('title'); $('wake-date').removeAttribute('title');
    timelineSteps = []; $('timeline-cards').innerHTML = '';
  }
}
function changePlan() {
  render(); const p = current();
  $('plan-status').textContent = p ? `Plan updated. Your timeline runs from ${fmt(p.wake)} to ${fmt(p.bed)}${nextDaySuffix(p.bed, p.wake)}.` : '';
}
form.addEventListener('submit', e => e.preventDefault());
form.addEventListener('change', e => {
  if (e.target.name !== 'anchor') return;
  const previousPlan = current();
  anchor = form.elements.anchor.value;
  if (previousPlan) timeInput.valueAsNumber = previousPlan[anchor] * 60000;
  updateTimeLabel();
  changePlan();
});
timeInput.addEventListener('input', changePlan);
$('inbed').addEventListener('change', changePlan);

function navigate() {
  const hash = location.hash;
  if (hash === '#form') { $('sleep-settings').open = true; timeInput.focus(); }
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
document.body.classList.toggle('returning', !!hasSavedPlan);
$('page-title').innerHTML = hasSavedPlan ? 'Your daily <em>rhythm.</em>' : 'Make room for <em>rest.</em>';
renderDate(); render(); navigate();
