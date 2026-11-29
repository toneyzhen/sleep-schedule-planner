// Run: node test.js
const assert = require('assert');
const { plan, schedule, bands, cleanLog, addNight, logStats, toICS } = require('./plan.js');
const t = (h, m = 0) => h * 60 + m;

// Typical day: wake 7:00, 8 h in bed
let p = plan(t(7), 8);
assert.strictEqual(p.bed, t(23));
assert.strictEqual(p.dim, t(20));
assert.strictEqual(p.coffee, t(14, 10));     // 23:00 - 8.8 h = 14:12, rounded earlier to 14:10
assert.strictEqual(p.preworkout, t(9, 45));  // 23:00 - 13.2 h = 9:48, rounded earlier to 9:45

// Bedtime before midnight with a long night: wake 6:00, 9 h
assert.strictEqual(plan(t(6), 9).bed, t(21));

// Bedtime after midnight: wake 9:30, 7 h -> bed 2:30, dim 23:30 the night before
p = plan(t(9, 30), 7);
assert.strictEqual(p.bed, t(2, 30));
assert.strictEqual(p.dim, t(23, 30));
assert.strictEqual(p.coffee, t(17, 40));     // 2:30 - 8.8 h = 17:42 -> 17:40

// Night shift: wake 14:00, 8 h -> bed 6:00
p = plan(t(14), 8);
assert.strictEqual(p.bed, t(6));
assert.strictEqual(p.dim, t(3));
assert.strictEqual(p.coffee, t(21, 10));     // 6:00 - 8.8 h = 21:12 -> 21:10

// Half-hour option
assert.strictEqual(plan(t(7), 7.5).bed, t(23, 30));

// Steps run in order of the day from waking, even when bedtime is after midnight
const order = ['daylight', 'preworkout', 'coffee', 'dim', 'bedroom', 'bed'];
assert.deepStrictEqual(schedule(plan(t(7), 8)).map(s => s.key), order);
assert.deepStrictEqual(schedule(plan(t(9, 30), 7)).map(s => s.key), order);
assert.deepStrictEqual(schedule(plan(t(14), 8)).map(s => s.key), order);
assert.ok(schedule(plan(t(7), 8.5)).at(-1).text.startsWith('8.5 hours'));

// Calendar file
const ics = toICS(plan(t(7), 8), new Date(2026, 11, 1), new Date(Date.UTC(2026, 10, 29, 12)));
assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
assert.ok(!/[^\r]\n/.test(ics), 'every line ends in CRLF');
assert.ok(ics.split('\r\n').every(l => l.length <= 75), 'lines folded at 75 octets');
const unfolded = ics.replace(/\r\n /g, '');
const count = re => (unfolded.match(re) || []).length;
assert.strictEqual(count(/BEGIN:VEVENT/g), 6);
assert.strictEqual(count(/RRULE:FREQ=DAILY/g), 6);
assert.strictEqual(count(/TRANSP:TRANSPARENT/g), 6);           // never shows as busy
assert.ok(unfolded.includes('DTSTART:20261201T094500'));       // last high-dose caffeine 9:45
assert.ok(unfolded.includes('DTSTART:20261201T141000'));       // last coffee 14:10 on Dec 1
assert.ok(unfolded.includes('DTSTART:20261201T230000'));       // bedtime 23:00
assert.ok(unfolded.includes('DTSTART:20261201T223000'));       // get the bedroom ready, 30 min before bed
assert.strictEqual(count(/TRIGGER:PT0M/g), 6);                 // every alert fires at its step
assert.ok(unfolded.includes('DTSTAMP:20261129T120000Z'));
assert.ok(unfolded.includes("Same time every day\\, weekends included")); // commas escaped
assert.ok(!/DESCRIPTION:[^\r]*[^\\],/.test(unfolded), 'every comma escaped');
const seq = d => Number(toICS(plan(t(7), 8), d, d).match(/SEQUENCE:(\d+)/)[1]);
assert.ok(seq(new Date(Date.UTC(2026, 11, 2))) > seq(new Date(Date.UTC(2026, 11, 1))), 'later download, higher SEQUENCE');
assert.ok(seq(new Date(Date.UTC(2100, 0, 1))) < 2 ** 31, 'SEQUENCE fits the iCalendar integer limit');

// Timeline: back-to-back parts that fill exactly 24 h from waking
for (const [w, h] of [[t(7), 8], [t(9, 30), 7], [t(14), 8], [t(6, 3), 9]]) {
  const b = bands(plan(w, h));
  assert.strictEqual(b.reduce((s, x) => s + x.length, 0), 1440);
  assert.strictEqual(b[0].from, w);
  b.forEach((x, i) => assert.strictEqual(x.to, b[(i + 1) % b.length].from));
  assert.ok(b.every(x => x.length > 0));
}
assert.deepStrictEqual(bands(plan(t(7), 8)).map(x => x.length), [165, 265, 350, 180, 480]);

// Sleep log
const night = (date, bed, wake) => ({ date, bed, wake });
assert.deepStrictEqual(cleanLog('junk'), []);
assert.deepStrictEqual(cleanLog([night('2026-11-28', t(23), t(7)), night('bad', 1, 2), null,
  night('2026-11-27', 1.5, t(7)), night('2026-11-26', t(23), 1440)]), [night('2026-11-28', t(23), t(7))]);
let log = addNight([], night('2026-11-28', t(23), t(7)));
log = addNight(log, night('2026-11-27', t(0, 10), t(6, 50)));   // 6 h 40 min in bed
log = addNight(log, night('2026-11-28', t(22, 45), t(7, 25)));  // same morning: replaces
assert.deepStrictEqual(log.map(n => n.date), ['2026-11-27', '2026-11-28']);
let st = logStats(log, t(7));
assert.strictEqual(st.earliest, t(6, 50));
assert.strictEqual(st.latest, t(7, 25));
assert.strictEqual(st.spread, 35);
assert.strictEqual(st.avgInBed, (400 + 520) / 2);
assert.strictEqual(st.short, 1);                                  // the 6 h 40 min night
assert.strictEqual(logStats([], t(7)), null);
// Wake times on both sides of midnight are 20 minutes apart, not 23 hours
st = logStats([night('2026-11-01', t(16), t(23, 50)), night('2026-11-02', t(16), t(0, 10))], t(0));
assert.strictEqual(st.spread, 20);
assert.strictEqual(st.earliest, t(23, 50));
// Only the last 7 nights count
log = [];
for (let d = 1; d <= 9; d++) log = addNight(log, night(`2026-11-0${d}`, t(23), d <= 2 ? t(10) : t(7)));
assert.strictEqual(logStats(log, t(7)).spread, 0);

console.log('all tests passed');
