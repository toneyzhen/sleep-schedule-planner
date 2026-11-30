// Presentation and local storage. Calculations and calendar data live in plan.js.
const RESEARCH = 'https://toneyzhen.github.io/health-optimizer/sleep.html#';
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = m => new Date(2000, 0, 1, Math.floor(m / 60), m % 60).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dur = m => [Math.floor(m / 60) && `${Math.floor(m / 60)} h`, (m % 60 || m < 60) && `${m % 60} min`].filter(Boolean).join(' ');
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
const savedPreferences = readJSON('sleep-preferences', {});
const habits = new Set(Array.isArray(savedPreferences?.habits)
  ? savedPreferences.habits.filter(k => HABITS.some(h => h.key === k))
  : HABITS.filter(h => h.selected).map(h => h.key));
const reminders = new Set(Array.isArray(savedPreferences?.reminders)
  ? savedPreferences.reminders.filter(k => [...CORE_KEYS, ...HABITS.map(h => h.key)].includes(k))
  : ['dim', 'bed']);
let log = cleanLog(readJSON('sleep-log', []));
let deletedNight = null, currentView = null, lastDay = today(), selectedStage = 'dim', selectedNight = null;

const ACTIONS = {
  daylight: 'Keep your wake time steady. Find daylight outdoors when it is available.',
  preworkout: 'Finish pre-workout or strong energy drinks by this time.',
  midday: 'Take an outdoor break when daylight is available. This time is flexible.',
  coffee: 'Finish your usual coffee by this time; stop earlier if caffeine affects your sleep.',
  meal: 'Finish your last meal before winding down.',
  dim: 'Switch to dim lamps and lower screen brightness.',
  bedroom: 'Make the room dark, quiet, and comfortable.',
  bed: 'Start your planned time in bed. Allow time to fall asleep.',
};
const bell = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 11h10l-1.5-2V6a3.5 3.5 0 0 0-7 0v3L3 11Zm3 2a2 2 0 0 0 4 0"/></svg>';
function current() {
  const wake = minutesOf($('wake')), hours = Number($('inbed').value);
  return Number.isFinite(wake) && BED_OPTIONS.includes(hours) ? plan(wake, hours) : null;
}
function persistPreferences() {
  return writeJSON('sleep-preferences', { habits: [...habits], reminders: [...reminders] });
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
function selectStage(key, p) {
  selectedStage = key;
  for (const button of $('evening-stages').querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.stage === key));
  $('evening-action').textContent = key === 'bed' ? `${ACTIONS.bed} Your wake time is ${fmt(p.wake)}.` : ACTIONS[key];
}
function renderEvening(p) {
  const t = restTimeline(p, clockNow());
  $('evening-duration').textContent = `${dur(t.wind)} wind-down · ${dur(t.rest)} planned time in bed`;
  $('evening-graphic').parentElement.style.setProperty('--bed-at', `${t.bedAt * 100}%`);
  $('evening-graphic').style.setProperty('--bed-at', `${t.bedAt * 100}%`);
  $('evening-graphic').setAttribute('aria-label', `Wind down from ${fmt(p.dim)}, bedtime ${fmt(p.bed)}, wake ${fmt(p.wake)}. The warm section is ${dur(t.wind)}; the blue section is ${dur(t.rest)}. The boundary marks bedtime.`);
  $('evening-stages').innerHTML = [['dim', p.dim, 'Dim lights'], ['bed', p.bed, 'Bedtime'], ['daylight', p.wake, 'Wake up']].map(([key, time, title]) =>
    `<button class="evening-stage" type="button" data-stage="${key}" aria-pressed="${selectedStage === key}"><strong>${esc(fmt(time))}</strong><span>${title}</span></button>`).join('');
  selectStage(selectedStage, p);
}
function updateEveningNow(p) {
  const t = restTimeline(p, clockNow()), marker = $('evening-now');
  marker.hidden = t.nowAt === null;
  $('evening-clock').classList.toggle('is-active', t.nowAt !== null);
  if (t.nowAt !== null) marker.style.left = `${Math.min(98, Math.max(2, t.nowAt * 100))}%`;
  $('evening-clock').textContent = t.nowAt === null ? `Starts in ${dur(wrap(p.dim - clockNow()))}` : `Now ${fmt(clockNow())}`;
}
$('evening-action').setAttribute('aria-live', 'polite');
$('evening-stages').addEventListener('click', e => {
  const button = e.target.closest('[data-stage]'), p = current();
  if (button && p) selectStage(button.dataset.stage, p);
});

const phaseIcons = {
  start: '<circle cx="8" cy="8" r="3"/><path d="M8 0v2m0 12v2M0 8h2m12 0h2M2 2l1.5 1.5m9 9L14 14M2 14l1.5-1.5m9-9L14 2"/>',
  day: '<path d="M1 12h14M3 9a5 5 0 0 1 10 0M8 1v2M1 4l2 2m10 0 2-2"/>',
  evening: '<path d="M13.5 10A6 6 0 0 1 6 2.5 6 6 0 1 0 13.5 10Z"/>',
};
function renderAgenda(p) {
  const open = new Set([...$('schedule').querySelectorAll('details[open]')].map(d => d.id));
  const groups = groupSchedule(p, [...habits]);
  $('step-count').textContent = `${groups.length} steps`;
  $('calendar-note').textContent = 'Calendar choices affect your next download. Import the file to activate alerts.';
  $('schedule').innerHTML = [['start', 'Start of day'], ['day', 'Daytime'], ['evening', 'Wind down']].map(([phase, title]) => {
    const rows = groups.filter(g => g.phase === phase);
    return rows.length ? `<section class="agenda-phase" data-phase="${phase}" aria-labelledby="phase-${phase}"><h3 class="phase-heading" id="phase-${phase}"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">${phaseIcons[phase]}</svg>${title}</h3><ol>${rows.map(g => {
      const kind = g.steps.length > 1 ? '2 actions' : g.steps[0].kind === 'Flexible' ? 'Flexible time' : g.steps[0].kind;
      const selected = g.steps.filter(s => reminders.has(s.key)), prefix = g.steps.length > 1 ? '' : g.steps[0].prefix.trim();
      return `<li class="agenda-row" id="moment-${g.id}" data-time="${g.time}" data-group="${g.id}"><details id="detail-${g.id}"${open.has('detail-' + g.id) ? ' open' : ''}>
        <summary><span class="agenda-time">${prefix ? `<small>${prefix}</small>` : ''}${esc(fmt(g.time))}</span><span><span class="agenda-title">${esc(g.title)}</span><span class="agenda-meta"><span class="agenda-kind" data-kind="${kind}">${kind}</span>${selected.length ? `<span class="reminder-state">${bell}Export selected${g.steps.length > 1 ? ` (${selected.length}/${g.steps.length})` : ''}</span>` : ''}</span></span><span class="chevron" aria-hidden="true"></span></summary>
        <div class="agenda-body">${g.steps.map(s => `<div>${g.steps.length > 1 ? `<h3>${esc(s.title)}</h3>` : ''}<p>${esc(s.text)}</p><p class="basis">${esc(s.basis)}</p><a class="source-link" href="${RESEARCH}${s.anchor}" target="_blank" rel="noopener">Guidance & source ↗<span class="sr-only"> (opens in a new tab)</span></a></div>`).join('')}</div></details></li>`;
    }).join('')}</ol></section>` : '';
  }).join('');
}
function updateNow(p) {
  const state = dayState(p, [...habits], clockNow());
  windowDates(p); updateEveningNow(p);
  $('next-label').textContent = state.resting ? 'Planned rest window' : state.until ? `Up next · in ${dur(state.until)}` : 'Now';
  $('next-title').textContent = state.resting ? 'Rest until ' + fmt(p.wake) : state.next.title;
  $('next-time').textContent = state.resting ? '' : (state.next.steps.length > 1 ? '' : state.next.steps[0].prefix) + fmt(state.next.time);
  $('next-description').textContent = state.resting ? 'Your next scheduled step is waking. You can record your actual times in the journal.'
    : state.next.steps.map(s => ACTIONS[s.key]).join(' ');
  $('next-link').href = state.resting ? '#journal' : '#moment-' + state.next.id;
  $('next-link').innerHTML = state.resting ? 'Journal →' : 'Details ↓';
  for (const row of $('schedule').querySelectorAll('.agenda-row')) {
    const next = !state.resting && row.dataset.group === state.next.id;
    row.classList.toggle('is-next', next); row.classList.toggle('is-past', state.resting || wrap(Number(row.dataset.time) - p.wake) < state.elapsed);
    if (next) row.setAttribute('aria-current', 'step'); else row.removeAttribute('aria-current');
    const kind = row.querySelector('.agenda-kind');
    kind.textContent = next ? `${state.until ? 'Up next' : 'Now'} · ${kind.dataset.kind}` : kind.dataset.kind;
  }
}
function render() {
  const p = current();
  $('plan-error').hidden = !!p;
  $('open-reminders').disabled = $('open-customize').disabled = $('schedule-reminders').disabled = $('use-plan').disabled = !p;
  $('evening-graphic').parentElement.hidden = !p;
  if (p) {
    writeJSON('sleep-plan', { wake: $('wake').value, inbed: $('inbed').value });
    $('bed-time').innerHTML = timeHTML(p.bed); $('wake-time').innerHTML = timeHTML(p.wake);
    $('window-duration').textContent = dur(p.hours * 60) + ' in bed';
    renderAgenda(p); renderEvening(p); updateNow(p);
  } else {
    $('bed-time').textContent = $('wake-time').textContent = '—';
    $('bed-date').textContent = $('wake-date').textContent = '';
    $('window-duration').textContent = 'Set wake time';
    $('schedule').innerHTML = ''; $('step-count').textContent = ''; $('calendar-note').textContent = '';
    $('next-label').textContent = 'Set up your plan'; $('next-title').textContent = 'What time will you wake up?';
    $('next-time').textContent = ''; $('next-description').textContent = 'Enter a wake time above to calculate your schedule.';
    $('next-link').href = '#form'; $('next-link').textContent = 'Set time ↑';
  }
  renderJournal(p);
}
function changePlan() {
  render(); const p = current();
  $('plan-status').textContent = p ? `Plan updated. Wind down at ${fmt(p.dim)}; bedtime ${fmt(p.bed)}.` : '';
}
$('form').addEventListener('submit', e => e.preventDefault());
$('wake').addEventListener('input', changePlan);
$('inbed').addEventListener('change', changePlan);

function updateCustomizePreview() {
  const p = current(); if (!p) return;
  const groups = groupSchedule(p, [...habits]);
  $('preview-count').textContent = `(${groups.length} steps)`;
  $('customize-preview').innerHTML = groups.map(g => `<li><time>${esc(fmt(g.time))}</time><span>${esc(g.title)}</span></li>`).join('');
}
$('habit-options').innerHTML = HABITS.map(h => `<label class="habit-option"><span><strong>${h.title}</strong><small>${h.text}</small></span><input type="checkbox" value="${h.key}"${habits.has(h.key) ? ' checked' : ''} aria-label="Show ${h.title} in my plan"></label>`).join('');
$('open-customize').addEventListener('click', () => {
  updateCustomizePreview(); $('customize-status').textContent = 'Changes update your plan immediately.';
  $('customize-dialog').showModal();
});
for (const id of ['close-customize', 'done-customize']) $(id).addEventListener('click', () => $('customize-dialog').close());
$('habit-options').addEventListener('change', e => {
  const input = e.target, p = current(); if (!p || !HABITS.some(h => h.key === input.value)) return;
  if (input.checked) habits.add(input.value); else habits.delete(input.value);
  const stored = persistPreferences(), step = schedule(p).find(s => s.key === input.value);
  const message = input.checked ? `Added: ${step.title}, ${step.prefix}${fmt(step.time)}.` : `Removed: ${step.title}.`;
  $('customize-status').textContent = message + (stored ? '' : ' Kept for this visit; browser storage is unavailable.');
  $('plan-status').textContent = message;
  render(); updateCustomizePreview();
});

function activeReminderSteps() {
  const p = current();
  return p ? schedule(p).filter(s => CORE_KEYS.includes(s.key) || habits.has(s.key)) : [];
}
function updateDownload() {
  const selected = activeReminderSteps().filter(s => reminders.has(s.key));
  $('ics').disabled = !selected.length || !current();
  $('ics').textContent = selected.length ? `Download ${selected.length} daily reminder${selected.length === 1 ? '' : 's'}` : 'Select a reminder to download';
  $('download-summary').textContent = selected.length
    ? `${selected.length} selected. Remove old repeating series before importing a changed plan.`
    : 'No reminders selected.';
}
function openReminders() {
  const start = new Date(); start.setDate(start.getDate() + 1);
  $('reminder-start').textContent = `Daily from ${dateText(today(start))} · Local time · Shows as free`;
  $('calendar-status').textContent = '';
  $('reminder-options').innerHTML = '<legend class="sr-only">Daily calendar reminders</legend>' + activeReminderSteps().map(s =>
    `<label class="reminder-option"><input type="checkbox" value="${s.key}"${reminders.has(s.key) ? ' checked' : ''}><span><strong>${esc(s.title)}</strong><small>${s.kind === 'Flexible' ? 'Flexible time' : s.kind}</small></span><time>${esc(fmt(s.time))}</time></label>`).join('');
  updateDownload(); $('reminder-dialog').showModal();
}
for (const id of ['open-reminders', 'schedule-reminders']) $(id).addEventListener('click', openReminders);
$('close-reminders').addEventListener('click', () => $('reminder-dialog').close());
$('reminder-options').addEventListener('change', e => {
  if (e.target.checked) reminders.add(e.target.value); else reminders.delete(e.target.value);
  const stored = persistPreferences();
  $('calendar-status').textContent = stored ? '' : 'These choices last only for this visit; browser storage is unavailable.';
  updateDownload(); const p = current(); if (p) { renderAgenda(p); updateNow(p); }
});
$('ics').addEventListener('click', () => {
  const p = current(), selected = activeReminderSteps().filter(s => reminders.has(s.key)).map(s => s.key);
  if (!p || !selected.length) return;
  const start = new Date(); start.setDate(start.getDate() + 1);
  const url = URL.createObjectURL(new Blob([toICS(p, start, new Date(), selected)], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'sleep-schedule.ics' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('calendar-status').textContent = 'File downloaded. Import sleep-schedule.ics into your calendar to activate alerts.';
});


function logStatus(message, error = false) {
  $('log-status').textContent = message; $('log-status').classList.toggle('error', error);
}
function persistLog(message) {
  const saved = writeJSON('sleep-log', log);
  logStatus(message + (saved ? '' : ' Browser storage is unavailable; this change lasts only while this page is open.'), !saved);
}
function updateEntryState() {
  const existing = log.some(n => n.date === $('log-date').value);
  $('entry-state').textContent = existing ? 'Editing saved night' : 'Actual times';
  $('save-night').textContent = existing ? 'Update night' : 'Save night';
  $('entry-hint').textContent = existing ? 'Saving replaces the entry for this morning.'
    : 'Use the morning you woke up.';
}
function loadEntry() {
  const night = log.find(n => n.date === $('log-date').value);
  $('log-bed').value = ''; $('log-wake').value = '';
  if (night) { $('log-bed').valueAsNumber = night.bed * 60000; $('log-wake').valueAsNumber = night.wake * 60000; }
  logStatus(''); updateEntryState();
}
function inspectNight(date) {
  const night = log.find(n => n.date === date), p = current(); if (!night || !p) return;
  selectedNight = date;
  const offset = wakeOffset(night.wake, p.wake);
  const difference = offset ? `${dur(Math.abs(offset))} ${offset < 0 ? 'before' : 'after'} your ${fmt(p.wake)} target` : `At your ${fmt(p.wake)} target`;
  $('chart-readout').innerHTML = `<strong>${esc(dateText(date, { weekday: 'long', month: 'short', day: 'numeric' }))} · ${esc(fmt(night.wake))}</strong><span>${esc(difference)}</span>`;
  for (const point of $('wake-chart').querySelectorAll('[data-chart-date]')) {
    const selected = point.dataset.chartDate === date;
    point.setAttribute('aria-pressed', String(selected)); point.setAttribute('tabindex', selected ? '0' : '-1');
  }
}
function renderChart(week, p) {
  if (!p || $('chart-figure').hidden || $('journal-view').hidden) return;
  const host = $('wake-chart'), width = Math.max(230, Math.round(host.clientWidth));
  const points = week.filter(d => d.night);
  if (!points.some(d => d.date === selectedNight)) selectedNight = points.at(-1)?.date;
  const focused = host.querySelector(':focus')?.dataset.chartDate;
  const scale = Math.max(60, ...points.map(d => Math.ceil(Math.abs(wakeOffset(d.night.wake, p.wake)) / 30) * 30));
  const left = 60, gap = (width - left - 20) / 6, x = i => left + i * gap;
  const y = n => 112 + wakeOffset(n.wake, p.wake) / scale * 68, hitWidth = Math.max(24, Math.min(44, gap - 2));
  const description = week.map(d => d.night ? `${dateText(d.date)}: woke at ${fmt(d.night.wake)}.` : `${dateText(d.date)}: not logged.`).join(' ');
  const lines = week.map((d, i) => d.night && i && week[i - 1].night
    ? `<line x1="${x(i - 1)}" y1="${y(week[i - 1].night)}" x2="${x(i)}" y2="${y(d.night)}" stroke="#bfd1c5" stroke-width="1.5" opacity=".65"/>` : '').join('');
  host.innerHTML = `<svg viewBox="0 0 ${width} 252" role="group" aria-labelledby="chart-title chart-description">
    <title id="chart-title">Wake times. Target ${esc(fmt(p.wake))}.</title><desc id="chart-description">${esc(description)} Select a dot for its exact time. Use left and right arrow keys to inspect other entries.</desc>
    <text x="0" y="22" fill="#a5b2bd" font-size="13">${esc(dur(scale))} earlier</text><line x1="0" y1="44" x2="${width}" y2="44" stroke="#3c4c5a"/>
    <text x="0" y="105" fill="#b8b2d3" font-size="13">Target</text><line x1="0" y1="112" x2="${width}" y2="112" stroke="#b8b2d3" stroke-dasharray="3 5" opacity=".65"/>
    <text x="0" y="202" fill="#a5b2bd" font-size="13">${esc(dur(scale))} later</text><line x1="0" y1="180" x2="${width}" y2="180" stroke="#3c4c5a"/>
    ${lines}${week.map((d, i) => {
      const weekday = dateText(d.date, { weekday: gap < 38 ? 'narrow' : 'short' });
      return `${d.night ? `<g class="chart-point" role="button" data-chart-date="${d.date}" tabindex="${d.date === selectedNight ? '0' : '-1'}" aria-pressed="${d.date === selectedNight}" aria-label="${esc(dateText(d.date))}, woke at ${esc(fmt(d.night.wake))}">
        <rect x="${x(i) - hitWidth / 2}" y="${y(d.night) - 22}" width="${hitWidth}" height="44" fill="transparent"/>
        <circle class="point-ring" cx="${x(i)}" cy="${y(d.night)}" r="10"/><circle class="point-dot" cx="${x(i)}" cy="${y(d.night)}" r="5" fill="#e3af8e" stroke="#19242e" stroke-width="1.5"/></g>`
        : `<text x="${x(i)}" y="218" text-anchor="middle" fill="#a5b2bd" font-size="13">—</text>`}
        <text x="${x(i)}" y="235" text-anchor="middle" fill="#cbd1d6" font-size="13">${esc(weekday)}</text>
        <text x="${x(i)}" y="251" text-anchor="middle" fill="#a5b2bd" font-size="13">${esc(dateText(d.date, { day: 'numeric' }))}</text>`;
    }).join('')}</svg>`;
  if (selectedNight) inspectNight(selectedNight);
  if (focused) host.querySelector(`[data-chart-date="${focused}"]`)?.focus({ preventScroll: true });
}
$('wake-chart').addEventListener('click', e => {
  const point = e.target.closest('[data-chart-date]'); if (point) { inspectNight(point.dataset.chartDate); point.focus({ preventScroll: true }); }
});
$('wake-chart').addEventListener('focusin', e => {
  const point = e.target.closest('[data-chart-date]'); if (point) inspectNight(point.dataset.chartDate);
});
$('wake-chart').addEventListener('keydown', e => {
  const point = e.target.closest('[data-chart-date]'); if (!point) return;
  const points = [...$('wake-chart').querySelectorAll('[data-chart-date]')], index = points.indexOf(point);
  if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) {
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? points.length - 1 : (index + (e.key === 'ArrowRight' ? 1 : -1) + points.length) % points.length;
    points[next].focus({ preventScroll: true });
  } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inspectNight(point.dataset.chartDate); }
});
function renderJournal(p) {
  const week = weekNights(log, today()), nights = week.filter(d => d.night).map(d => d.night), n = nights.length;
  const st = p && logStats(nights, p.wake);
  $('entry-intro').hidden = !!log.length;
  $('journal-layout').classList.toggle('single-entry', !n);
  $('journal-overview').hidden = !n;
  $('history-section').hidden = !log.length;
  $('chart-figure').hidden = $('chart-readout').hidden = n < 2 || !p;
  $('week-metrics').hidden = n < 2;
  $('week-title').textContent = n === 1 ? '1 morning this week' : 'Wake times';
  $('week-range').textContent = `${dateText(week[0].date, { month: 'short', day: 'numeric' })} – ${dateText(week[6].date, { month: 'short', day: 'numeric' })}`;
  $('week-insight').textContent = n === 1
    ? `${dateText(nights[0].date)}: woke at ${fmt(nights[0].wake)}, with ${dur(wrap(nights[0].wake - nights[0].bed))} in bed. Add another morning to compare wake times.`
    : !st ? 'Set a wake time in Daily plan to compare your mornings with a target.'
    : st.spread ? `Wake times span ${dur(st.spread)} across ${n} recorded mornings.`
    : `The same wake time across ${n} recorded mornings: ${fmt(st.earliest)}.`;
  const average = n ? Math.round(nights.reduce((sum, night) => sum + wrap(night.wake - night.bed), 0) / n) : 0;
  $('week-metrics').innerHTML = n >= 2 ? `<div><strong>${n} / 7</strong><span>Mornings recorded</span></div><div><strong>${dur(average)}</strong><span>Average time in bed</span></div>` : '';
  renderChart(week, p);
  $('history-count').textContent = `${log.length} night${log.length === 1 ? '' : 's'}`;
  $('log-list').innerHTML = log.length ? `<ul class="history-list">${log.slice().reverse().map(night => `<li class="history-row"><div><strong>${esc(dateText(night.date))}</strong><small>${night.date.slice(0, 4)}</small></div><div>${esc(fmt(night.bed))} → ${esc(fmt(night.wake))}<small>Bedtime → wake time</small></div><div><strong>${dur(wrap(night.wake - night.bed))}</strong><small>Time in bed</small></div><div class="history-buttons"><button type="button" class="text-button" data-edit="${night.date}" aria-label="Edit night ending ${esc(dateText(night.date))}">Edit</button><button type="button" class="text-button" data-delete="${night.date}" aria-label="Delete night ending ${esc(dateText(night.date))}">Delete</button></div></li>`).join('')}</ul>` : '';
  updateEntryState();
}

$('log-date').value = $('log-date').max = today();
$('log-date').addEventListener('change', loadEntry);
$('use-plan').addEventListener('click', () => {
  const p = current(); if (!p) return;
  $('log-bed').valueAsNumber = p.bed * 60000; $('log-wake').valueAsNumber = p.wake * 60000;
  logStatus('Planned times filled in. Check them, then save to confirm what happened.');
});
$('logform').addEventListener('submit', e => {
  e.preventDefault();
  const night = { date: $('log-date').value, bed: minutesOf($('log-bed')), wake: minutesOf($('log-wake')) };
  if (!cleanLog([night]).length || night.date > today()) { logStatus('Choose a valid morning, today or earlier, and enter both times.', true); return; }
  const duration = wrap(night.wake - night.bed);
  if (!duration || duration > 16 * 60) { logStatus('Check the times and AM or PM. Time in bed must be more than zero and no more than 16 hours.', true); return; }
  const replacing = log.some(n => n.date === night.date);
  log = addNight(log, night);
  persistLog(`${replacing ? 'Updated' : 'Saved'} ${dateText(night.date)}.`);
  deletedNight = null; $('delete-feedback').hidden = true;
  renderJournal(current());
});
$('log-list').addEventListener('click', e => {
  const button = e.target.closest('button'); if (!button) return;
  const date = button.dataset.edit || button.dataset.delete;
  if (button.dataset.edit) {
    $('log-date').value = date; loadEntry();
    $('entry-title').scrollIntoView({ block: 'start' }); $('log-bed').focus({ preventScroll: true });
  } else {
    deletedNight = log.find(n => n.date === date);
    log = log.filter(n => n.date !== date);
    if ($('log-date').value === date) loadEntry();
    persistLog(`Deleted ${dateText(date)}.`); $('delete-feedback').hidden = false;
    renderJournal(current());
    $('undo-delete').focus({ preventScroll: true });
  }
});
$('undo-delete').addEventListener('click', () => {
  if (!deletedNight) return;
  const restoredDate = deletedNight.date;
  log = addNight(log, deletedNight); deletedNight = null;
  $('delete-feedback').hidden = true;
  renderJournal(current());
  if ($('log-date').value === restoredDate) loadEntry();
  persistLog('Night restored.');
  document.querySelector(`[data-edit="${restoredDate}"]`).focus();
});
$('dismiss-delete').addEventListener('click', () => {
  deletedNight = null; $('delete-feedback').hidden = true;
  ($('log-list').querySelector('button') || $('save-night')).focus();
});

function navigate(initial = false) {
  const hash = location.hash;
  if (hash && !['#plan', '#journal', '#agenda', '#form'].includes(hash) && !hash.startsWith('#moment-')) return;
  const view = hash === '#journal' ? 'journal' : 'plan', changed = currentView !== view;
  currentView = view;
  $('plan-view').hidden = view !== 'plan'; $('journal-view').hidden = view !== 'journal';
  for (const name of ['plan', 'journal']) {
    if (name === view) $(name + '-link').setAttribute('aria-current', 'page');
    else $(name + '-link').removeAttribute('aria-current');
  }
  $('page-title').innerHTML = view === 'journal' ? 'Sleep journal' : hasSavedPlan ? 'Daily plan' : 'Make room for <em>rest.</em>';
  document.title = view === 'journal' ? 'Sleep journal · Sleep Planner' : 'Daily plan · Sleep Planner';
  if (view === 'journal') renderJournal(current());
  if (hash === '#form') { $('sleep-settings').open = true; $('wake').focus(); }
  else if (hash.startsWith('#moment-')) {
    const row = document.getElementById(hash.slice(1));
    if (row) { row.querySelector('details').open = true; row.scrollIntoView({ block: 'start' }); if (!initial) row.querySelector('summary').focus({ preventScroll: true }); }
  } else if (changed && !initial) {
    scrollTo({ top: 0, behavior: 'instant' });
    $('page-title').setAttribute('tabindex', '-1'); $('page-title').focus({ preventScroll: true });
  }
}
$('next-link').addEventListener('click', () => {
  const row = document.getElementById($('next-link').hash.slice(1));
  if (row?.querySelector('details')) row.querySelector('details').open = true;
});
addEventListener('hashchange', () => navigate());
let resizeFrame;
addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame);
  resizeFrame = requestAnimationFrame(() => renderChart(weekNights(log, today()), current()));
});
function tick() {
  renderDate();
  const p = current(); if (p) updateNow(p);
  if (today() !== lastDay) { lastDay = today(); $('log-date').max = lastDay; renderJournal(p); }
}
setInterval(tick, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
renderDate(); render(); loadEntry(); navigate(true);
