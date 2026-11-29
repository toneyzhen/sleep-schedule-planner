// Sleep schedule math. Times are minutes after midnight (0-1439).
// Every health number comes from the Health Optimizer Sleep page, which cites its sources:
// https://toneyzhen.github.io/health-optimizer/sleep.html
// If that page changes a number, change it here too.
const DAY = 1440;
const COFFEE_HOURS = 8.8;      // typical coffee, 107 mg per 250 mL: finish 8.8 h before bed (Gardiner 2023)
const PREWORKOUT_HOURS = 13.2; // standard pre-workout serving, 217.5 mg: 13.2 h before bed (Gardiner 2023)
const DIM_HOURS = 3;           // keep light dim from 3 h before bed (Brown 2022)
const MIN_SLEEP_HOURS = 7;     // adults need 7+ h of actual sleep (Watson 2015)
const BED_OPTIONS = [7, 7.5, 8, 8.5, 9]; // hours in bed
const READY_MIN = 30;          // not research: "get the bedroom ready" comes this long before bed
// With at most 9 h in bed, every cutoff lands after waking (13.2 + 9 < 24), so no "before you wake" case.

const wrap = m => ((m % DAY) + DAY) % DAY;
const floor5 = m => Math.floor(m / 5) * 5; // round cutoffs earlier, never later

function plan(wake, hoursInBed) {
  const bed = wrap(wake - hoursInBed * 60);
  return {
    wake,
    bed,
    hours: hoursInBed,
    dim: wrap(bed - DIM_HOURS * 60),
    ready: wrap(bed - READY_MIN),
    coffee: wrap(floor5(bed - COFFEE_HOURS * 60)),
    preworkout: wrap(floor5(bed - PREWORKOUT_HOURS * 60)),
  };
}

// The day's steps in order, starting at waking. The page and the calendar file both use this list.
// `key` is part of each reminder's calendar UID: never rename one.
function schedule(p) {
  return [
    { key: 'daylight', time: p.wake, prefix: '', anchor: 'regularity', title: 'Wake up and get daylight',
      text: 'Same time every day, weekends included. Get outside in daylight soon after.' },
    { key: 'preworkout', time: p.preworkout, prefix: 'by ', anchor: 'caffeine', title: 'Last high-dose caffeine',
      text: 'A pre-workout drink (about 217 mg of caffeine) or anything as strong needs about 13 hours to clear before bed.' },
    { key: 'coffee', time: p.coffee, prefix: 'by ', anchor: 'caffeine', title: 'Last coffee',
      text: 'Finish a typical cup (about 107 mg of caffeine) about 9 hours before bed. This is an average: if caffeine keeps you up, stop earlier.' },
    { key: 'dim', time: p.dim, prefix: 'from ', anchor: 'light', title: 'Dim the lights',
      text: 'Switch to dim, warm lamps and turn screen brightness down for the last 3 hours.' },
    { key: 'bedroom', time: p.ready, prefix: '', anchor: 'room', title: 'Get the bedroom ready',
      text: 'Keep it from getting hot, with bedding that keeps you comfortably warm. Make it dark and quiet too.' },
    { key: 'bed', time: p.bed, prefix: '', anchor: 'duration', title: 'Bedtime',
      text: `${p.hours} hours before your wake time.` },
  ].sort((a, b) => wrap(a.time - p.wake) - wrap(b.time - p.wake));
}

// The 24 hours from waking, split into back-to-back parts for the timeline.
function bands(p) {
  const parts = [['Any caffeine', p.wake], ['Regular coffee only', p.preworkout], ['No caffeine', p.coffee],
    ['Dim light', p.dim], ['Sleep', p.bed]];
  return parts.map(([name, from], i) => {
    const to = parts[(i + 1) % parts.length][1];
    return { name, from, to, length: wrap(to - from) };
  });
}

// Sleep log: one night per morning date ('YYYY-MM-DD'), bed and wake in minutes after midnight.
const isMinute = m => Number.isInteger(m) && m >= 0 && m < DAY;
// Stored data can be stale or edited by hand: keep only well-formed nights.
const cleanLog = raw => Array.isArray(raw)
  ? raw.filter(n => n && /^\d{4}-\d{2}-\d{2}$/.test(n.date) && isMinute(n.bed) && isMinute(n.wake)) : [];
// A second entry for the same morning replaces the first. Oldest first.
const addNight = (log, night) =>
  [...log.filter(n => n.date !== night.date), night].sort((a, b) => a.date.localeCompare(b.date));

// How steady the last 7 logged wake times were, measured against the planned wake time.
function logStats(log, targetWake) {
  const nights = log.slice(-7);
  if (!nights.length) return null;
  const offsets = nights.map(n => wrap(n.wake - targetWake + DAY / 2) - DAY / 2); // -720..719, so 23:50 vs 0:10 is 20 min
  const inBed = nights.map(n => wrap(n.wake - n.bed));
  const lo = Math.min(...offsets), hi = Math.max(...offsets);
  return {
    nights,
    earliest: wrap(targetWake + lo),
    latest: wrap(targetWake + hi),
    spread: hi - lo,
    avgInBed: Math.round(inBed.reduce((a, b) => a + b, 0) / nights.length),
    short: inBed.filter(m => m < MIN_SLEEP_HOURS * 60).length, // under 7 h in bed means under 7 h of sleep
  };
}

const pad = n => String(n).padStart(2, '0');
const hhmm = m => pad(Math.floor(m / 60)) + pad(m % 60);

// iCalendar text: one daily repeating event per step, starting on `startDate` (a Date).
// Times are "floating" (no time zone), so they follow the device's local time.
// Stable UIDs plus a SEQUENCE that grows with each download let a re-import replace the old reminders.
function toICS(p, startDate, now = new Date()) {
  const day = startDate.getFullYear() + pad(startDate.getMonth() + 1) + pad(startDate.getDate());
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const seq = Math.floor((now - Date.UTC(2026, 0, 1)) / 60000); // minutes since 2026: grows, fits the 32-bit limit
  const esc = s => s.replace(/[\\;,]/g, c => '\\' + c);
  // shortcut: folds by characters, correct only for ASCII text; count bytes if non-ASCII text is added.
  const fold = line => line.match(/.{1,74}/g).join('\r\n ');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Health Optimizer//Sleep Schedule Planner//EN', 'CALSCALE:GREGORIAN'];
  for (const s of schedule(p)) {
    lines.push('BEGIN:VEVENT', `UID:sleep-schedule-${s.key}@health-optimizer`, `DTSTAMP:${stamp}`, `SEQUENCE:${seq}`,
      `DTSTART:${day}T${hhmm(s.time)}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
      'TRANSP:TRANSPARENT', // show as free, so reminders never block meetings
      `SUMMARY:${esc(s.title)}`, `DESCRIPTION:${esc(s.text)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(s.title)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n'; // the iCalendar format requires CRLF line endings
}

if (typeof module !== 'undefined') module.exports = { plan, schedule, bands, cleanLog, addNight, logStats, toICS, BED_OPTIONS };
