// Run: node test.js
const assert = require('assert');
const { plan, schedule, toICS } = require('./plan.js');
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
const order = ['daylight', 'preworkout', 'coffee', 'dim', 'bed'];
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
assert.strictEqual(count(/BEGIN:VEVENT/g), 5);
assert.strictEqual(count(/RRULE:FREQ=DAILY/g), 5);
assert.strictEqual(count(/TRANSP:TRANSPARENT/g), 5);           // never shows as busy
assert.ok(unfolded.includes('DTSTART:20261201T094500'));       // last high-dose caffeine 9:45
assert.ok(unfolded.includes('DTSTART:20261201T141000'));       // last coffee 14:10 on Dec 1
assert.ok(unfolded.includes('DTSTART:20261201T230000'));       // bedtime 23:00
assert.strictEqual(count(/TRIGGER:-PT30M/g), 1);               // only bedtime alerts early
assert.ok(unfolded.includes('DTSTAMP:20261129T120000Z'));
assert.ok(unfolded.includes("Same time every day\\, weekends included")); // commas escaped
assert.ok(!/DESCRIPTION:[^\r]*[^\\],/.test(unfolded), 'every comma escaped');
const seq = d => Number(toICS(plan(t(7), 8), d, d).match(/SEQUENCE:(\d+)/)[1]);
assert.ok(seq(new Date(Date.UTC(2026, 11, 2))) > seq(new Date(Date.UTC(2026, 11, 1))), 'later download, higher SEQUENCE');
assert.ok(seq(new Date(Date.UTC(2100, 0, 1))) < 2 ** 31, 'SEQUENCE fits the iCalendar integer limit');

console.log('all tests passed');
