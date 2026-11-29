// Sleep schedule math. Times are minutes after midnight (0-1439).
// Every number comes from the Health Optimizer Sleep page, which cites its sources:
// https://toneyzhen.github.io/health-optimizer/sleep.html
const DAY = 1440;
const COFFEE_HOURS = 8.8;      // typical coffee: finish 8.8 h before bed (Gardiner 2023)
const PREWORKOUT_HOURS = 13.2; // high-dose pre-workout drink: 13.2 h before bed (Gardiner 2023)
const DIM_HOURS = 3;           // keep light dim from 3 h before bed (Brown 2022)
const BED_OPTIONS = [7, 7.5, 8, 8.5, 9]; // hours in bed; 7+ h of sleep is the target (Watson 2015)
// With at most 9 h in bed, every cutoff lands after waking (13.2 + 9 < 24), so no "before you wake" case.

const wrap = m => ((m % DAY) + DAY) % DAY;
const floor5 = m => Math.floor(m / 5) * 5; // round cutoffs earlier, never later

function plan(wake, hoursInBed) {
  const bed = wrap(wake - hoursInBed * 60);
  return {
    wake,
    bed,
    dim: wrap(bed - DIM_HOURS * 60),
    coffee: wrap(floor5(bed - COFFEE_HOURS * 60)),
    preworkout: wrap(floor5(bed - PREWORKOUT_HOURS * 60)),
  };
}

const pad = n => String(n).padStart(2, '0');
const hhmm = m => pad(Math.floor(m / 60)) + pad(m % 60);

// iCalendar text: one daily repeating event per reminder, starting on `startDate` (a Date).
// Times are "floating" (no time zone), so they follow the device's local time.
// Stable UIDs mean re-importing updates the reminders instead of duplicating them.
function toICS(p, startDate, now = new Date()) {
  const day = startDate.getFullYear() + pad(startDate.getMonth() + 1) + pad(startDate.getDate());
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const events = [
    ['daylight', p.wake, 'Morning daylight', 'Get outside in daylight soon after waking.'],
    ['coffee', p.coffee, 'Last coffee', 'Finish coffee by now to protect tonight\'s sleep.'],
    ['dim', p.dim, 'Dim the lights', 'Switch to dim warm lamps and turn screen brightness down.'],
    ['bed', p.bed, 'Bedtime', 'Lights out. Same wake time tomorrow.'],
  ];
  const esc = s => s.replace(/[\\;,]/g, c => '\\' + c);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Health Optimizer//Sleep Schedule Planner//EN', 'CALSCALE:GREGORIAN'];
  for (const [key, t, title, note] of events) {
    lines.push('BEGIN:VEVENT', `UID:sleep-schedule-${key}@health-optimizer`, `DTSTAMP:${stamp}`,
      `DTSTART:${day}T${hhmm(t)}00`, 'DURATION:PT15M', 'RRULE:FREQ=DAILY',
      `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(note)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n'; // the iCalendar format requires CRLF line endings
}

if (typeof module !== 'undefined') module.exports = { plan, toICS, wrap, BED_OPTIONS };
