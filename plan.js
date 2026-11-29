// Sleep schedule math. Times are minutes after midnight (0-1439).
// Every health number comes from the Health Optimizer Sleep page, which cites its sources:
// https://toneyzhen.github.io/health-optimizer/sleep.html
// If that page changes a number, change it here too.
const DAY = 1440;
const COFFEE_HOURS = 8.8;      // typical coffee, 107 mg per 250 mL: finish 8.8 h before bed (Gardiner 2023)
const PREWORKOUT_HOURS = 13.2; // standard pre-workout serving, 217.5 mg: 13.2 h before bed (Gardiner 2023)
const DIM_HOURS = 3;           // keep light dim from 3 h before bed (Brown 2022)
const BED_OPTIONS = [7, 7.5, 8, 8.5, 9]; // hours in bed; 7+ h of sleep is the target (Watson 2015)
const BED_ALERT_MIN = 30;      // not research: the bedtime alert fires early so there is time to get ready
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
    { key: 'bed', time: p.bed, prefix: '', anchor: 'duration', title: 'Bedtime',
      text: `${p.hours} hours before your wake time.` },
  ].sort((a, b) => wrap(a.time - p.wake) - wrap(b.time - p.wake));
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
    const bed = s.key === 'bed';
    lines.push('BEGIN:VEVENT', `UID:sleep-schedule-${s.key}@health-optimizer`, `DTSTAMP:${stamp}`, `SEQUENCE:${seq}`,
      `DTSTART:${day}T${hhmm(s.time)}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
      'TRANSP:TRANSPARENT', // show as free, so reminders never block meetings
      `SUMMARY:${esc(s.title)}`, `DESCRIPTION:${esc(s.text)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY',
      `DESCRIPTION:${bed ? `Bedtime in ${BED_ALERT_MIN} minutes` : esc(s.title)}`,
      `TRIGGER:${bed ? `-PT${BED_ALERT_MIN}M` : 'PT0M'}`, 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n'; // the iCalendar format requires CRLF line endings
}

if (typeof module !== 'undefined') module.exports = { plan, schedule, toICS, BED_OPTIONS, BED_ALERT_MIN };
