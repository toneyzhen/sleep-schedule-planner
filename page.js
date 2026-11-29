// UI only. Schedule calculations and calendar generation live in plan.js.
const RESEARCH = 'https://toneyzhen.github.io/health-optimizer/sleep.html#';
const $ = id => document.getElementById(id);
const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = m => new Date(2000, 0, 1, Math.floor(m / 60), m % 60)
  .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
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
if (savedPlan && typeof savedPlan.wake === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(savedPlan.wake)) $('wake').value = savedPlan.wake;
if (savedPlan && BED_OPTIONS.includes(Number(savedPlan.inbed))) $('inbed').value = savedPlan.inbed;
const savedPreferences = readJSON('sleep-preferences', {});
const habits = new Set(Array.isArray(savedPreferences?.habits)
  ? savedPreferences.habits.filter(k => HABITS.some(h => h.key === k))
  : HABITS.filter(h => h.selected).map(h => h.key));
const reminders = new Set(Array.isArray(savedPreferences?.reminders)
  ? savedPreferences.reminders.filter(k => [...CORE_KEYS, ...HABITS.map(h => h.key)].includes(k))
  : ['dim', 'bed']);
let log = cleanLog(readJSON('sleep-log', []));
let deletedNight = null;
let currentView = null;
let lastDay = today();

function current() {
  const wake = minutesOf($('wake')), hours = Number($('inbed').value);
  return Number.isFinite(wake) && BED_OPTIONS.includes(hours) ? plan(wake, hours) : null;
}
function persistPreferences() {
  writeJSON('sleep-preferences', { habits: [...habits], reminders: [...reminders] });
}
function timeHTML(m) {
  const parts = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' })
    .formatToParts(new Date(2000, 0, 1, Math.floor(m / 60), m % 60));
  return esc(parts.filter(p => p.type !== 'dayPeriod').map(p => p.value).join('').trim())
    + (parts.some(p => p.type === 'dayPeriod') ? ` <small>${esc(parts.find(p => p.type === 'dayPeriod').value)}</small>` : '');
}
function renderDate() {
  const d = new Date();
  $('today-label').innerHTML = `${esc(d.toLocaleDateString([], { weekday: 'long' }))}<span>${esc(d.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' }))}</span>`;
}
function windowDates(p) {
  const d = new Date();
  d.setHours(0, p.wake, 0, 0);
  if (clockNow() < p.wake) d.setDate(d.getDate() - 1);
  const bed = new Date(d); bed.setMinutes(bed.getMinutes() + wrap(p.bed - p.wake));
  const wake = new Date(d); wake.setDate(wake.getDate() + 1);
  $('bed-date').textContent = dateText(today(bed));
  $('wake-date').textContent = dateText(today(wake));
}
function renderDial(p, now) {
  const daytime = wrap(p.dim - p.wake), awake = wrap(p.bed - p.wake), elapsed = wrap(now - p.wake);
  const angle = now / DAY * 2 * Math.PI - Math.PI / 2;
  const point = (radius, a) => [140 + Math.cos(a) * radius, 140 + Math.sin(a) * radius];
  const ticks = Array.from({ length: 48 }, (_, i) => {
    const a = i / 48 * 2 * Math.PI - Math.PI / 2, from = point(i % 6 ? 111 : 108, a), to = point(115, a);
    return `<line x1="${from[0]}" y1="${from[1]}" x2="${to[0]}" y2="${to[1]}" stroke="#8e9ba8" stroke-opacity="${i % 6 ? '.25' : '.6'}"/>`;
  }).join('');
  const segment = (start, length, color) => `<circle cx="140" cy="140" r="91" fill="none" stroke="${color}" stroke-width="10" pathLength="1440" stroke-dasharray="${length - 5} ${DAY - length + 5}" stroke-dashoffset="${-start}" transform="rotate(-90 140 140)"/>`;
  const dot = point(91, angle);
  $('rhythm-dial').innerHTML = `<title id="dial-title">Your 24-hour rhythm</title><desc id="dial-description">Wake at ${esc(fmt(p.wake))}, wind down at ${esc(fmt(p.dim))}, and plan for bed at ${esc(fmt(p.bed))}. ${dur(p.hours * 60)} in bed. The marker shows now, ${esc(fmt(now))}.</desc>
    ${ticks}<circle cx="140" cy="140" r="77" fill="none" stroke="#a9b3c6" stroke-opacity=".08"/>
    ${segment(p.wake, daytime, '#d3c2a0')}${segment(p.dim, awake - daytime, '#e3af8e')}${segment(p.bed, DAY - awake, '#b8b2d3')}
    <g fill="#9ca9b4" font-family="DM Sans, sans-serif" font-size="8" text-anchor="middle"><text x="140" y="16">12 AM</text><text x="266" y="143">6 AM</text><text x="140" y="272">12 PM</text><text x="14" y="143">6 PM</text></g>
    <circle cx="${dot[0]}" cy="${dot[1]}" r="6" fill="#f1eee6" stroke="#25313c" stroke-width="3"/>
    <path d="M148 85a12 12 0 0 1-15-15 12 12 0 1 0 15 15Z" fill="none" stroke="#c9c2df" stroke-width="1.3" transform="translate(0 14)"/>
    <text x="140" y="151" text-anchor="middle" fill="#f1eee6" font-family="Fraunces, Georgia, serif" font-size="45" letter-spacing="-2">${p.hours}<tspan font-size="24" letter-spacing="0"> h</tspan></text>
    <text x="140" y="172" text-anchor="middle" fill="#adb8c4" font-family="DM Sans, sans-serif" font-size="8" letter-spacing="2">SET ASIDE FOR REST</text>
    <text x="140" y="195" text-anchor="middle" fill="#b8cbbf" font-family="DM Sans, sans-serif" font-size="9">Now · ${esc(fmt(now))}</text>`;
  $('rhythm-strip').innerHTML = `<span style="width:${daytime / DAY * 100}%"></span><span style="width:${(awake - daytime) / DAY * 100}%"></span><span style="width:${p.hours / 24 * 100}%"></span><i style="left:${elapsed / DAY * 100}%"></i>`;
}

const phaseIcons = {
  start: '<circle cx="8" cy="8" r="3"/><path d="M8 0v2m0 12v2M0 8h2m12 0h2M2 2l1.5 1.5m9 9L14 14M2 14l1.5-1.5m9-9L14 2"/>',
  day: '<path d="M1 12h14M3 9a5 5 0 0 1 10 0M8 1v2M1 4l2 2m10 0 2-2"/>',
  evening: '<path d="M13.5 10A6 6 0 0 1 6 2.5 6 6 0 1 0 13.5 10Z"/>',
};
function renderAgenda(p) {
  const open = new Set([...$('schedule').querySelectorAll('details[open]')].map(d => d.id));
  const groups = groupSchedule(p, [...habits]);
  $('step-count').textContent = `${groups.length} moments`;
  $('schedule').innerHTML = [
    ['start', 'Start of day'], ['day', 'Through the day'], ['evening', 'Wind down'],
  ].map(([phase, title]) => {
    const rows = groups.filter(g => g.phase === phase);
    if (!rows.length) return '';
    return `<section class="agenda-phase" data-phase="${phase}" aria-labelledby="phase-${phase}">
      <h3 class="phase-heading" id="phase-${phase}"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true">${phaseIcons[phase]}</svg>${title}</h3>
      <ol>${rows.map(g => {
        const kind = g.steps.length > 1 ? 'Two ways to wind down' : (g.steps[0].kind === 'Flexible' ? 'Flexible time' : g.steps[0].kind);
        const prefix = g.steps.length > 1 ? '' : g.steps[0].prefix.trim();
        return `<li class="agenda-row" id="moment-${g.id}" data-time="${g.time}" data-group="${g.id}">
          <details id="detail-${g.id}"${open.has('detail-' + g.id) ? ' open' : ''}>
            <summary><span class="agenda-time">${prefix ? `<small>${prefix}</small>` : ''}${esc(fmt(g.time))}</span><span><span class="agenda-title">${esc(g.title)}</span><span class="agenda-kind" data-kind="${kind}">${kind}</span></span><span class="chevron" aria-hidden="true"></span></summary>
            <div class="agenda-body">${g.steps.map(s => `<div>${g.steps.length > 1 ? `<h3>${esc(s.title)} <span class="sr-only">${s.prefix}${esc(fmt(s.time))}</span></h3>` : ''}<p>${esc(s.text)}</p><p class="basis">${esc(s.basis)}</p><a class="source-link" href="${RESEARCH}${s.anchor}" target="_blank" rel="noopener">Guidance & source <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a></div>`).join('')}</div>
          </details></li>`;
      }).join('')}</ol></section>`;
  }).join('');
}
function updateNow(p) {
  const now = clockNow(), state = dayState(p, [...habits], now);
  renderDial(p, now);
  windowDates(p);
  $('next-label').textContent = state.resting ? 'In your planned rest window'
    : state.until ? `Up next · in ${dur(state.until)}` : 'Your next moment · now';
  $('next-title').textContent = state.resting ? 'Room to rest, until ' + fmt(p.wake) : state.next.title;
  $('next-description').textContent = state.resting ? 'Your next daily anchor is waking. This is your plan, not a sleep measurement.'
    : `${fmt(state.next.time)} · ${state.next.steps.length > 1 ? 'Finish your meal and switch to softer light.' : state.next.steps[0].kind === 'Flexible' ? 'A suggested time. Move this moment to suit your day.' : 'A small anchor in your daily rhythm.'}`;
  $('next-symbol').textContent = state.resting ? '☾' : '↗';
  $('next-link').href = '#moment-' + state.next.id;
  for (const row of $('schedule').querySelectorAll('.agenda-row')) {
    const next = !state.resting && row.dataset.group === state.next.id;
    row.classList.toggle('is-next', next);
    row.classList.toggle('is-past', state.resting || wrap(Number(row.dataset.time) - p.wake) < state.elapsed);
    if (next) row.setAttribute('aria-current', 'step'); else row.removeAttribute('aria-current');
    const kind = row.querySelector('.agenda-kind');
    kind.textContent = next ? `${state.until ? 'Up next' : 'Now'} · ${kind.dataset.kind}` : kind.dataset.kind;
  }
}
function render() {
  const p = current();
  $('plan-error').hidden = !!p;
  $('open-reminders').disabled = !p;
  $('use-plan').disabled = !p;
  if (p) {
    writeJSON('sleep-plan', { wake: $('wake').value, inbed: $('inbed').value });
    $('bed-time').innerHTML = timeHTML(p.bed); $('wake-time').innerHTML = timeHTML(p.wake);
    $('window-duration').textContent = dur(p.hours * 60) + ' in bed';
    renderAgenda(p); updateNow(p);
  } else {
    $('bed-time').textContent = '—'; $('wake-time').textContent = '—';
    $('bed-date').textContent = ''; $('wake-date').textContent = '';
    $('window-duration').textContent = 'Set your wake time';
    $('rhythm-dial').innerHTML = '<title id="dial-title">Your 24-hour rhythm</title><desc id="dial-description">Set a wake time to see your rhythm.</desc>'; $('rhythm-strip').innerHTML = '';
    $('schedule').innerHTML = ''; $('step-count').textContent = '';
    $('next-label').textContent = 'Your daily plan'; $('next-title').textContent = 'What time will you wake up?';
    $('next-description').textContent = 'Enter a wake time above to see your sleep window and next moment.';
    $('next-link').href = '#form';
  }
  renderJournal(p);
}
$('form').addEventListener('submit', e => e.preventDefault());
$('wake').addEventListener('input', render);
$('inbed').addEventListener('change', render);
$('habit-options').innerHTML = HABITS.map(h => `<label class="habit-option"><span><strong>${h.title}</strong><small>${h.text}</small></span><input type="checkbox" value="${h.key}"${habits.has(h.key) ? ' checked' : ''} aria-label="Include ${h.title} in your plan"></label>`).join('');
$('habit-options').addEventListener('change', e => {
  const input = e.target;
  if (!HABITS.some(h => h.key === input.value)) return;
  if (input.checked) habits.add(input.value); else habits.delete(input.value);
  persistPreferences(); render();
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
    ? `${selected.length} selected · Repeats daily. Updating an old import? Remove its old series first.`
    : 'No reminders selected. Your plan still works without them.';
}
$('open-reminders').addEventListener('click', () => {
  const start = new Date(); start.setDate(start.getDate() + 1);
  $('reminder-start').textContent = `Daily from ${dateText(today(start))} · Local time · Shows as free`;
  $('calendar-status').textContent = '';
  $('reminder-options').innerHTML = '<legend class="sr-only">Daily calendar reminders</legend>' + activeReminderSteps().map(s =>
    `<label class="reminder-option"><input type="checkbox" value="${s.key}"${reminders.has(s.key) ? ' checked' : ''}><span><strong>${esc(s.title)}</strong><small>${s.kind === 'Flexible' ? 'Suggested time' : s.kind}</small></span><time>${esc(fmt(s.time))}</time></label>`).join('');
  updateDownload(); $('reminder-dialog').showModal();
});
$('close-reminders').addEventListener('click', () => $('reminder-dialog').close());
$('reminder-options').addEventListener('change', e => {
  if (e.target.checked) reminders.add(e.target.value); else reminders.delete(e.target.value);
  $('calendar-status').textContent = '';
  persistPreferences(); updateDownload();
});
$('ics').addEventListener('click', () => {
  const p = current(), selected = activeReminderSteps().filter(s => reminders.has(s.key)).map(s => s.key);
  if (!p || !selected.length) return;
  const start = new Date(); start.setDate(start.getDate() + 1);
  const url = URL.createObjectURL(new Blob([toICS(p, start, new Date(), selected)], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'sleep-schedule.ics' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('calendar-status').textContent = 'Calendar file downloaded. Import sleep-schedule.ics into your calendar to activate reminders.';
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
  $('entry-state').textContent = existing ? 'Editing a saved night' : 'Your actual times';
  $('save-night').textContent = existing ? 'Update night' : 'Save night';
  $('entry-hint').textContent = existing ? 'Saving replaces the entry for this morning. Use your actual times.'
    : 'Enter what actually happened. The date is the morning you woke up.';
}
function loadEntry() {
  const night = log.find(n => n.date === $('log-date').value);
  $('log-bed').value = ''; $('log-wake').value = '';
  if (night) { $('log-bed').valueAsNumber = night.bed * 60000; $('log-wake').valueAsNumber = night.wake * 60000; }
  logStatus(''); updateEntryState();
}
function renderChart(week, p) {
  if (!p) {
    $('wake-chart').innerHTML = '<p class="history-empty">Set a wake time in Daily plan to compare your mornings.</p>';
    return;
  }
  const offset = n => wrap(n.wake - p.wake + DAY / 2) - DAY / 2;
  const scale = Math.max(60, ...week.filter(x => x.night).map(x => Math.ceil(Math.abs(offset(x.night)) / 30) * 30));
  const mobile = innerWidth <= 680, width = mobile ? 360 : 520, left = mobile ? 87 : 100;
  const x = i => left + i * (width - left - 25) / 6, y = n => 112 + offset(n) / scale * 68;
  const description = week.map(d => d.night ? `${dateText(d.date)}: woke at ${fmt(d.night.wake)}.` : `${dateText(d.date)}: not logged.`).join(' ');
  const lines = week.map((d, i) => d.night && i && week[i - 1].night
    ? `<line x1="${x(i - 1)}" y1="${y(week[i - 1].night)}" x2="${x(i)}" y2="${y(d.night)}" stroke="#b8cbbf" stroke-width="1.5" opacity=".6"/>` : '').join('');
  $('wake-chart').innerHTML = `<svg viewBox="0 0 ${width} 245" role="img" aria-labelledby="chart-title chart-description">
    <title id="chart-title">Wake times for the past seven mornings. Target ${esc(fmt(p.wake))}.</title><desc id="chart-description">${esc(description)}</desc>
    <text x="4" y="42" fill="#9ca9b4" font-size="11">${esc(dur(scale))} earlier</text><line x1="${left - 10}" y1="44" x2="${width - 8}" y2="44" stroke="#33414e" opacity=".6"/>
    <text x="4" y="108" fill="#b8b2d3" font-size="11">${esc(fmt(p.wake))}</text><text x="4" y="123" fill="#9ca9b4" font-size="9">YOUR TARGET</text><line x1="${left - 10}" y1="112" x2="${width - 8}" y2="112" stroke="#b8b2d3" stroke-dasharray="3 5" opacity=".55"/>
    <text x="4" y="184" fill="#9ca9b4" font-size="11">${esc(dur(scale))} later</text><line x1="${left - 10}" y1="180" x2="${width - 8}" y2="180" stroke="#33414e" opacity=".6"/>
    ${lines}${week.map((d, i) => `${d.night ? `<circle cx="${x(i)}" cy="${y(d.night)}" r="4.5" fill="#d9b699" stroke="#17212b" stroke-width="2"><title>${esc(dateText(d.date))}: ${esc(fmt(d.night.wake))}</title></circle>` : `<text x="${x(i)}" y="198" text-anchor="middle" fill="#70808f" font-size="10">—</text>`}
    <text x="${x(i)}" y="221" text-anchor="middle" fill="${d.date === today() ? '#f1eee6' : '#9ca9b4'}" font-size="11">${esc(dateText(d.date, { weekday: 'short' }))}</text>
    <text x="${x(i)}" y="238" text-anchor="middle" fill="#8293a4" font-size="10">${esc(dateText(d.date, { month: 'numeric', day: 'numeric' }))}</text>`).join('')}
    </svg>`;
}
function renderJournal(p) {
  const week = weekNights(log, today()), nights = week.filter(d => d.night).map(d => d.night), n = nights.length;
  const st = p && logStats(nights, p.wake);
  $('week-range').textContent = `${dateText(week[0].date, { month: 'short', day: 'numeric' })} – ${dateText(week[6].date, { month: 'short', day: 'numeric' })}`;
  renderChart(week, p);
  $('week-insight').textContent = !n ? 'Your rhythm starts with one morning. Log a night to place your first dot.'
    : n === 1 ? 'One morning recorded. A few more entries will help you see how your wake times vary.'
    : !st ? 'Set your planned wake time to compare these mornings with your target.'
    : st.spread ? `Across ${n} logged mornings, your wake times span ${dur(st.spread)}. The gaps are unlogged days.`
    : `The same wake time across ${n} logged mornings: ${fmt(st.earliest)}. Keep logging to see the longer picture.`;
  const average = n ? Math.round(nights.reduce((sum, night) => sum + wrap(night.wake - night.bed), 0) / n) : null;
  $('week-metrics').innerHTML = `<div><strong>${n}<span> / 7</span></strong><span>Mornings recorded this week</span></div><div><strong>${average === null ? '—' : dur(average)}</strong><span>Average time in bed${n === 1 ? ' · 1 night' : ''}</span></div>`;
  $('history-count').textContent = `${log.length} night${log.length === 1 ? '' : 's'} recorded`;
  $('log-list').innerHTML = !log.length ? '<p class="history-empty">No nights recorded yet. Your first check-in can be a small one.</p>'
    : `<ul class="history-list">${log.slice().reverse().map(night => `<li class="history-row"><div><strong>${esc(dateText(night.date))}</strong><small>${night.date.slice(0, 4)}</small></div><div>${esc(fmt(night.bed))} → ${esc(fmt(night.wake))}<small>Bedtime → wake time</small></div><div><strong>${dur(wrap(night.wake - night.bed))}</strong><small>Time in bed</small></div><div class="history-buttons"><button type="button" class="text-button" data-edit="${night.date}" aria-label="Edit night ending ${esc(dateText(night.date))}">Edit</button><button type="button" class="text-button" data-delete="${night.date}" aria-label="Delete night ending ${esc(dateText(night.date))}">Delete</button></div></li>`).join('')}</ul>`;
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
  $('page-title').innerHTML = view === 'journal' ? 'Notice your <em>rhythm.</em>' : 'Make room for <em>rest.</em>';
  $('page-eyebrow').textContent = view === 'journal' ? 'A moment to notice' : 'A rhythm to return to';
  document.title = view === 'journal' ? 'Sleep journal · Sleep Planner' : 'Sleep Planner · Your daily rhythm';
  if (hash.startsWith('#moment-')) {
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
addEventListener('resize', () => renderChart(weekNights(log, today()), current()));
function tick() {
  renderDate();
  const p = current(); if (p) updateNow(p);
  if (today() !== lastDay) {
    lastDay = today(); $('log-date').max = lastDay; renderJournal(p);
  }
}
setInterval(tick, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
renderDate(); render(); loadEntry(); navigate(true);
