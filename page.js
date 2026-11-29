// Page behavior. Loaded after plan.js, whose functions it uses.
const RESEARCH = 'https://toneyzhen.github.io/health-optimizer/sleep.html#';
const $ = id => document.getElementById(id);
const fmt = m => new Date(2000, 0, 1, Math.floor(m / 60), m % 60)
  .toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const dur = m => [Math.floor(m / 60) && `${Math.floor(m / 60)} h`, (m % 60 || m < 60) && `${m % 60} min`]
  .filter(Boolean).join(' ');                                   // "35 min", "8 h", "7 h 20 min"
const hm = m => `${Math.floor(m / 60)}h${m % 60 ? pad(m % 60) : ''}`; // "2h45", fits inside a timeline part
const day = iso => new Date(iso + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
const minutesOf = input => Math.round(input.valueAsNumber / 60000);
const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

for (const h of BED_OPTIONS) $('inbed').add(new Option(`${h} hours`, h, false, h === 8));

// Remember the last inputs on this device (optional; works without storage)
try {
  const saved = JSON.parse(localStorage.getItem('sleep-plan') || 'null');
  if (saved) { $('wake').value = saved.wake; $('inbed').value = saved.inbed; }
} catch (e) {}
if ($('inbed').selectedIndex < 0) $('inbed').value = 8; // saved value no longer an option

function current() {
  const ms = $('wake').valueAsNumber; // NaN when the box is empty
  return Number.isNaN(ms) ? null : plan(ms / 60000, Number($('inbed').value));
}

function render() {
  const p = current();
  if (!p) return;
  try { localStorage.setItem('sleep-plan', JSON.stringify({ wake: $('wake').value, inbed: $('inbed').value })); } catch (e) {}
  $('schedule').innerHTML = schedule(p).map(s => `
    <li><span class="time">${s.prefix}${fmt(s.time)}</span>
    <div><h2>${s.title}</h2><p>${s.text} <a class="why" href="${RESEARCH}${s.anchor}">Why</a></p></div></li>`).join('');
  // Screen readers hear this one line on each change, not the whole list
  $('summary').textContent = `Bedtime ${fmt(p.bed)}. Last coffee by ${fmt(p.coffee)}.`;

  const b = bands(p);
  $('timeline').setAttribute('aria-label', 'Your day from waking: ' +
    b.map(x => `${x.name} ${fmt(x.from)} to ${fmt(x.to)}`).join(', '));
  $('timeline').innerHTML = b.map((x, i) => `<span class="band b${i}" style="flex-grow:${x.length}"
    title="${x.name}: ${fmt(x.from)} to ${fmt(x.to)}, ${dur(x.length)}">${hm(x.length)}</span>`).join('');
  $('legend').innerHTML = b.map((x, i) =>
    `<li><i class="b${i}"></i>${x.name} <span>${fmt(x.from)}–${fmt(x.to)}</span></li>`).join('');
  fitLabels();
  renderLog(p);
}

// Hide a timeline part's label when the part is too narrow to hold it
function fitLabels() {
  for (const el of $('timeline').children) el.classList.toggle('nolabel', el.scrollWidth > el.clientWidth);
}

// Sleep log, kept in this browser only
let log = [];
try { log = cleanLog(JSON.parse(localStorage.getItem('sleep-log') || '[]')); } catch (e) {}
const saveLog = () => { try { localStorage.setItem('sleep-log', JSON.stringify(log)); return true; } catch (e) { return false; } };

function renderLog(p) {
  const st = logStats(log, p.wake);
  if (!st) { $('log-stats').innerHTML = '<li>No nights logged yet.</li>'; $('log-list').innerHTML = ''; return; }
  const n = st.nights.length;
  $('log-stats').innerHTML = [
    `Last ${n === 1 ? 'night' : `${n} nights`} logged.`,
    st.spread ? `Woke between ${fmt(st.earliest)} and ${fmt(st.latest)}: a ${dur(st.spread)} spread. Target: ${fmt(p.wake)}.`
      : `Woke at ${fmt(st.earliest)} every time. Target: ${fmt(p.wake)}.`,
    `Average time in bed: ${dur(st.avgInBed)}.`,
    `Under ${MIN_SLEEP_HOURS} hours in bed: ${st.short} of ${n} ${n === 1 ? 'night' : 'nights'}.`,
  ].map(s => `<li>${s}</li>`).join('');
  $('log-list').innerHTML = st.nights.slice().reverse().map(x => `<li><span class="time">${day(x.date)}</span>
    <span>${fmt(x.bed)} – ${fmt(x.wake)} · ${dur(wrap(x.wake - x.bed))}</span>
    <button type="button" class="link-btn" data-date="${x.date}" aria-label="Delete ${day(x.date)}">Delete</button></li>`).join('');
}

$('logform').addEventListener('submit', e => {
  e.preventDefault();
  const night = { date: $('log-date').value, bed: minutesOf($('log-bed')), wake: minutesOf($('log-wake')) };
  if (!cleanLog([night]).length) return;
  // Typo guard, not a health number: catches AM/PM slips like bed 11:00 AM, wake 7:00 AM (20 h)
  if (wrap(night.wake - night.bed) > 16 * 60) {
    $('log-status').textContent = 'That is over 16 hours in bed. Check AM and PM, then save again.';
    return;
  }
  log = addNight(log, night);
  $('log-status').textContent = saveLog() ? `Saved ${day(night.date)}.`
    : 'Saved for now, but this browser blocks storage, so the log is gone when you close the page.';
  if (!current()) $('log-status').textContent += ' Enter your wake time above to see your stats.';
  render();
});

$('log-list').addEventListener('click', e => {
  const date = e.target.dataset.date;
  if (!date) return;
  log = log.filter(n => n.date !== date);
  saveLog();
  $('log-status').textContent = `Deleted ${day(date)}.`;
  render();
});

$('log-date').value = $('log-date').max = today();
addEventListener('resize', fitLabels);
document.fonts?.ready.then(fitLabels);

$('ics').addEventListener('click', () => {
  const p = current();
  if (!p) return;
  const start = new Date(); start.setDate(start.getDate() + 1);
  const url = URL.createObjectURL(new Blob([toICS(p, start)], { type: 'text/calendar' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'sleep-schedule.ics' });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('wake').addEventListener('input', render);
$('inbed').addEventListener('change', render);
render();
