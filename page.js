// Presentation and local storage. Schedule calculations live in plan.js.
const RESEARCH = 'https://toneyzhen.github.io/health-optimizer/sleep.html#';
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = m => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dur = m => [Math.floor(m / 60) && `${Math.floor(m / 60)} h`, (m % 60 || m < 60) && `${m % 60} min`].filter(Boolean).join(' ');
const weekday = date => date.toLocaleDateString([], { weekday: 'short' });
const minutesOf = input => Math.round(input.valueAsNumber / 60000);
const clockMinutes = date => date.getHours() * 60 + date.getMinutes();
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
timeInput.value = hasSavedPlan ? savedTime : timeInput.defaultValue;
if (hasSavedPlan) {
  $('inbed').value = savedPlan.inbed;
}
form.elements.anchor.value = anchor;
updateTimeLabel();
let activePlan;

function showSettings(open) {
  $('sleep-settings').hidden = !open;
  $('edit-times').setAttribute('aria-expanded', String(open));
}
$('edit-times').addEventListener('click', () => showSettings($('sleep-settings').hidden));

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
function cycleDates(p, date) {
  // Use local calendar days so a clock change doesn't move the displayed dates.
  const start = new Date(date);
  start.setHours(12, 0, 0, 0);
  if (clockMinutes(date) < p.wake) start.setDate(start.getDate() - 1);
  const following = new Date(start);
  following.setDate(following.getDate() + 1);
  return { start, following };
}
function renderDates(p, date, days) {
  $('today-label').textContent = date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const bedtime = p.bed < p.wake ? days.following : days.start;
  for (const [id, day] of [['bed-date', bedtime], ['wake-date', days.following]]) {
    const label = $(id);
    const title = day.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
    if (label.title === title) continue;
    label.textContent = weekday(day);
    label.title = title;
  }
}
const CARD_TITLES = {
  daylight: 'Wake & find daylight', midday: 'Step outside',
  meal: 'Finish your meal', dim: 'Dim the lights', bedroom: 'Prepare your bedroom', bed: 'Head to bed',
};

function stepTime(step, p, following, nextWake = false, prefix = step.prefix) {
  const dateLabel = nextWake || step.time < p.wake ? ` ${weekday(following)}` : '';
  return prefix + fmt(step.time) + dateLabel;
}

function sharedTimeCue(step) {
  return step.prefix ? `${step.prefix}then` : 'then';
}

function centerOnTrack(label, position) {
  const width = $('timeline-track').clientWidth;
  return Math.max(0, Math.min(width - label.offsetWidth, position - label.offsetWidth / 2));
}
function updateMarkerLabels() {
  const now = $('timeline-now').offsetLeft;
  const nowLabel = $('timeline-now-label');
  nowLabel.style.left = `${centerOnTrack(nowLabel, now) - now + 1}px`;
  const ticks = $('timeline-ticks');
  const next = ticks.querySelector('.is-next'), focused = ticks.querySelector('.is-focused');
  const nextLabel = $('timeline-step-label'), inspectedLabel = $('timeline-inspected-label');
  const nextLeft = placeMarkerLabel(nextLabel, next, 'Next ');
  const inspectedLeft = placeMarkerLabel(inspectedLabel, focused === next ? null : focused);
  if (next && !inspectedLabel.hidden
    && inspectedLeft < nextLeft + nextLabel.offsetWidth + 8
    && nextLeft < inspectedLeft + inspectedLabel.offsetWidth + 8) {
    inspectedLabel.hidden = true;
  }
}

function placeMarkerLabel(label, marker, prefix = '') {
  label.hidden = !marker;
  if (!marker) return 0;
  const day = marker.dataset.day;
  const time = fmt(Number(marker.dataset.time));
  const text = prefix + time + (day ? ` ${day}` : '');
  if (label.textContent !== text) label.textContent = text;
  const left = centerOnTrack(label, marker.offsetLeft);
  label.style.left = `${left}px`;
  return left;
}
function renderTimeline(p) {
  const model = dayTimeline(p, clockMinutes(new Date()));
  $('timeline-cards').innerHTML = model.steps.map(s => `<li class="timeline-item" id="moment-${s.key}" data-key="${s.key}" data-time="${s.time}" data-phase="${s.phase}">
    <button class="timeline-card" type="button" data-step="${s.key}" aria-haspopup="dialog">
      <span class="card-copy"><span class="card-time"><span>${s.kind === 'Estimate' ? '' : s.prefix}${esc(fmt(s.time))}</span>${s.time < p.wake ? ' <span class="card-day"></span>' : ''}</span>
      <strong class="card-title">${esc(CARD_TITLES[s.key] ?? s.title)}</strong></span>
    </button></li>`).join('');
  $('timeline-ticks').innerHTML = groupSchedule(p).map(g => `<span class="timeline-tick" data-time="${g.time}" style="left:${wrap(g.time - p.wake) / model.duration * 100}%"></span>`).join('');
  updateNow(p);
}
function highlightStep(key) {
  const focusedTime = key ? $('moment-' + key)?.dataset.time : null;
  for (const tick of $('timeline-ticks').children) tick.classList.toggle('is-focused', tick.dataset.time === focusedTime);
  for (const row of $('timeline-cards').children) row.classList.toggle('is-focused', row.dataset.key === key);
  updateMarkerLabels();
}
function openStep(keys, nextWake = false) {
  const p = activePlan;
  const selected = schedule(p).filter(s => keys.includes(s.key)); if (!selected.length) return;
  const { following } = cycleDates(p, new Date());
  const grouped = selected.length > 1;
  $('step-dialog-title').textContent = grouped ? `At ${stepTime(selected[0], p, following, nextWake, '')}` : selected[0].title;
  const details = selected.map(s => `<section class="step-detail">${grouped ? `<h3>${esc(s.title)}</h3>` : ''}
    ${grouped ? '' : `
    <p class="step-meta">${esc(stepTime(s, p, following, nextWake))} · ${s.kind === 'Flexible' ? 'Flexible time' : s.kind === 'Estimate' ? 'Estimated cutoff' : s.kind === 'Anchor' ? 'Your schedule' : 'Evening guidance'}</p>
    `}
    <p class="step-instruction">${esc(s.text)}</p>
    ${grouped ? `<p class="basis">${esc(s.basis)}</p>` : `<details class="timing-note"><summary>About this timing<span class="chevron" aria-hidden="true"></span></summary><p class="basis">${esc(s.basis)}</p></details>`}
    <a class="source-link" href="${RESEARCH}${s.anchor}" target="_blank" rel="noopener">Guidance & source ↗<span class="sr-only"> (opens in a new tab)</span></a></section>`).join('');
  $('step-details').innerHTML = grouped
    ? `<ul class="step-summary">${selected.map(s => `<li>${esc(s.title)} ${esc(sharedTimeCue(s))}</li>`).join('')}</ul>
       <details class="timing-note group-guidance"><summary>Timing & sources<span class="chevron" aria-hidden="true"></span></summary>${details}</details>`
    : details;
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
  const { next, resting } = dayState(activePlan, clockMinutes(new Date()));
  openStep(next.steps.map(s => s.key), resting);
});

function updateNow(p) {
  const date = new Date(), now = clockMinutes(date);
  const state = dayState(p, now), days = cycleDates(p, date);
  const duration = wrap(p.bed - p.wake);
  const elapsed = Math.min(state.elapsed, duration);
  const crossesMidnight = p.bed < p.wake;
  const showDays = crossesMidnight || now < p.wake;
  const bedDay = crossesMidnight ? days.following : days.start;
  $('timeline-wake').textContent = `${fmt(p.wake)} ${weekday(days.start)}`;
  $('timeline-bed').textContent = fmt(p.bed) + (showDays ? ` ${weekday(bedDay)}` : '');
  renderDates(p, date, days);
  const progress = $('timeline-track');
  progress.style.setProperty('--elapsed', `${elapsed / duration * 100}%`);
  const nowLabel = state.resting ? `Rest window · ${fmt(now)}` : `Now ${fmt(now)}`;
  $('timeline-now-label').textContent = nowLabel;

  const grouped = state.next.steps.length > 1;
  const sharedTime = grouped ? stepTime(state.next.steps[0], p, days.following, false, '') : '';
  const nextLabel = state.resting ? 'Next wake' : state.until ? 'Up next' : 'Now';
  const countdown = state.until ? `in ${dur(state.until)}` : '';
  $('next-label').textContent = nextLabel;
  $('next-shared-time').hidden = !grouped;
  $('next-shared-time').textContent = sharedTime;
  $('next-countdown').textContent = countdown;
  const nextActions = state.next.steps.map(step => {
    const estimate = step.kind === 'Estimate';
    const time = stepTime(step, p, days.following, state.resting, estimate ? '' : step.prefix);
    return { title: CARD_TITLES[step.key] ?? step.title, time: grouped ? sharedTimeCue(step) : estimate ? `${time} · estimate` : time };
  });
  $('next-steps').innerHTML = nextActions.map(action =>
    `<span class="next-step-line"><strong>${esc(action.title)}</strong> <span class="next-time">${esc(action.time)}</span></span>`
  ).join('');
  const nextDescription = [nextLabel, sharedTime, ...nextActions.map(action => `${action.title} ${action.time}`), countdown]
    .filter(Boolean).join('. ') + '.';
  $('next-step').setAttribute('aria-label', `${nextDescription} View guidance`);
  progress.setAttribute('aria-valuemax', duration);
  progress.setAttribute('aria-valuenow', elapsed);
  progress.setAttribute('aria-valuetext', `${nowLabel}. ${nextDescription}`);

  const nextKeys = new Set(state.resting ? [] : state.next.steps.map(s => s.key));
  const nextDay = weekday(days.following);
  for (const row of $('timeline-cards').children) {
    const next = nextKeys.has(row.dataset.key);
    row.classList.toggle('is-next', next);
    row.classList.toggle('is-past', !next && (state.resting || wrap(Number(row.dataset.time) - p.wake) < state.elapsed));
    const card = row.querySelector('button');
    if (next) card.setAttribute('aria-current', 'step'); else card.removeAttribute('aria-current');
    const day = row.querySelector('.card-day');
    if (day && day.textContent !== nextDay) day.textContent = nextDay;
  }
  for (const tick of $('timeline-ticks').children) {
    const time = Number(tick.dataset.time);
    tick.classList.toggle('is-next', !state.resting && time === state.next.time);
    tick.dataset.day = time < p.wake ? nextDay : '';
  }
  updateMarkerLabels();
}
function renderPlan(p) {
  activePlan = p;
  $('bed-time').innerHTML = timeHTML(p.bed);
  $('wake-time').innerHTML = timeHTML(p.wake);
  renderTimeline(p);
}
function changePlan() {
  const p = current();
  $('plan-error').hidden = !!p;
  timeInput.setAttribute('aria-invalid', String(!p));
  if (!p) {
    timeInput.setAttribute('aria-describedby', 'plan-error');
    return;
  }
  timeInput.removeAttribute('aria-describedby');
  writeJSON('sleep-plan', { anchor, time: timeInput.value, inbed: $('inbed').value });
  renderPlan(p);
  $('plan-status').textContent = `Plan updated. Your timeline runs from ${fmt(p.wake)} to ${$('timeline-bed').textContent}.`;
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
  if (hash === '#form') { showSettings(true); timeInput.focus(); }
  else if (hash.startsWith('#moment-')) {
    const row = document.getElementById(hash.slice(1));
    if (row) { row.scrollIntoView({ block: 'center' }); row.querySelector('button').focus({ preventScroll: true }); openStep([row.dataset.key]); }
  }
}
addEventListener('hashchange', navigate);
function tick() {
  updateNow(activePlan);
}
const timelineResize = new ResizeObserver(updateMarkerLabels);
timelineResize.observe($('timeline-track'));
timelineResize.observe($('timeline-now-label'));
timelineResize.observe($('timeline-step-label'));
setTimeout(() => { tick(); setInterval(tick, 60000); }, 60000 - Date.now() % 60000); // refresh on the minute
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
renderPlan(current());
navigate();
