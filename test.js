// Run: node test.js
const assert = require('assert');
const { plan, schedule, groupSchedule, dayState, dayTimeline, layoutTimeline, wakeOffset, weekNights, cleanLog, addNight, logStats, toICS } = require('./plan.js');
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
const order = ['daylight', 'preworkout', 'midday', 'coffee', 'meal', 'dim', 'bedroom', 'bed'];
assert.deepStrictEqual(schedule(plan(t(7), 8)).map(s => s.key), order);
assert.deepStrictEqual(schedule(plan(t(9, 30), 7)).map(s => s.key), order);
assert.deepStrictEqual(schedule(plan(t(14), 8)).map(s => s.key), order);
for (const h of [7, 7.5, 8, 8.5, 9]) assert.deepStrictEqual(schedule(plan(t(6, 3), h)).map(s => s.key), order);
p = plan(t(7), 8);
assert.strictEqual(p.meal, t(20));                 // 3 h before 23:00
assert.strictEqual(p.midday, t(13, 30));           // halfway from 7:00 to 20:00

// All eight habits are always present, with simultaneous actions sharing one marker.
const groups = groupSchedule(p);
assert.strictEqual(groups.length, 7);
assert.strictEqual(groups.reduce((n, g) => n + g.steps.length, 0), 8);
assert.deepStrictEqual(groups.find(g => g.time === t(20)).steps.map(s => s.key), ['meal', 'dim']);
assert.ok(schedule(plan(t(7), 8.5)).at(-1).text.startsWith('8.5 hours'));

// Next-up considers every habit. Bedtime itself is current; the following minute
// starts the planned rest window and points to the next wake time.
assert.strictEqual(dayState(p, t(8)).next.id, 'preworkout');
assert.strictEqual(dayState(p, t(10)).next.id, 'midday');
assert.strictEqual(dayState(p, t(20)).next.steps.length, 2);
assert.strictEqual(dayState(p, t(7)).until, 0);
assert.strictEqual(dayState(p, t(23)).resting, false);
assert.strictEqual(dayState(p, t(23)).next.id, 'bed');
assert.strictEqual(dayState(p, t(23, 1)).resting, true);
assert.strictEqual(dayState(p, t(3)).resting, true);
assert.strictEqual(dayState(p, t(6, 59)).until, 1);
assert.strictEqual(dayState(p, t(7)).resting, false);
const latePlan = plan(t(9, 30), 7);
assert.strictEqual(dayState(latePlan, t(0, 30)).resting, false);
assert.strictEqual(dayState(latePlan, t(0, 30)).next.id, 'bedroom');
assert.strictEqual(dayState(latePlan, t(3)).resting, true);
assert.strictEqual(dayState(plan(t(14), 8), t(5, 45)).next.id, 'bed');

// Axis bounds never move with the clock: 7 AM -> 11 PM is always a 16-hour span.
let timeline = dayTimeline(p, t(12));
assert.strictEqual(timeline.duration, 960);
assert.strictEqual(timeline.progress, 300 / 960);
assert.strictEqual(timeline.steps.length, 8);
assert.strictEqual(timeline.steps[0].at, 0);
assert.strictEqual(timeline.steps.at(-1).at, 1);
assert.strictEqual(dayTimeline(p, t(7)).progress, 0);
assert.strictEqual(dayTimeline(p, t(23)).progress, 1);
assert.strictEqual(dayTimeline(p, t(3)).progress, 1);
assert.strictEqual(dayTimeline(p, t(3)).resting, true);
assert.strictEqual(dayTimeline(p, t(6, 59)).progress, 1);
assert.strictEqual(dayTimeline(p, t(7)).resting, false);
assert.strictEqual(dayTimeline(latePlan, t(1)).progress, 930 / 1020);
assert.strictEqual(dayTimeline(plan(t(14), 8), t(4)).progress, 840 / 960);
assert.deepStrictEqual(layoutTimeline(dayTimeline(p, t(8)).steps, 343, 128),
  layoutTimeline(dayTimeline(p, t(17)).steps, 343, 128));

// Every card stays attached to its true anchor and inside the timeline. No cards
// in a row overlap, including tied times and the 30-minute bedtime cluster.
for (const width of [240, 273, 300, 343, 720, 992, 1440]) {
  for (const wake of [0, t(7), t(14, 30)]) for (const hours of [7, 8, 9]) {
    const model = dayTimeline(plan(wake, hours), 0);
    const requested = Math.min(144, Math.max(112, Math.floor(width * .145)));
    const layout = layoutTimeline(model.steps, width, requested, 10);
    assert.strictEqual(layout.cards.length, 8);
    for (const card of layout.cards) {
      assert.ok(card.left >= -0.001 && card.left + card.width <= width + 0.001);
      assert.ok(card.anchor >= card.left - 0.001 && card.anchor <= card.left + card.width + 0.001);
      for (const other of layout.cards) if (card.index < other.index && card.lane === other.lane) {
        assert.ok(card.left + card.width + 10 <= other.left + 0.001, 'cards overlap');
      }
    }
    const meal = layout.cards.find(c => c.key === 'meal'), dim = layout.cards.find(c => c.key === 'dim');
    assert.strictEqual(meal.anchor, dim.anchor);
    assert.notStrictEqual(meal.lane, dim.lane);
  }
}
// Chart readouts use signed differences rather than a 24-hour jump at midnight.
assert.strictEqual(wakeOffset(t(23, 50), t(0, 10)), -20);
assert.strictEqual(wakeOffset(t(0, 10), t(23, 50)), 20);
assert.strictEqual(wakeOffset(t(7), t(7)), 0);

// Calendar file
const ics = toICS(plan(t(7), 8), new Date(2026, 11, 1), new Date(Date.UTC(2026, 10, 29, 12)));
assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
assert.ok(!/[^\r]\n/.test(ics), 'every line ends in CRLF');
assert.ok(ics.split('\r\n').every(l => l.length <= 75), 'lines folded at 75 octets');
const unfolded = ics.replace(/\r\n /g, '');
const count = re => (unfolded.match(re) || []).length;
assert.strictEqual(count(/BEGIN:VEVENT/g), 8);
assert.strictEqual(count(/RRULE:FREQ=DAILY/g), 8);
assert.strictEqual(count(/TRANSP:TRANSPARENT/g), 8);           // never shows as busy
assert.ok(unfolded.includes('DTSTART:20261201T094500'));       // last high-dose caffeine 9:45
assert.ok(unfolded.includes('DTSTART:20261201T141000'));       // last coffee 14:10 on Dec 1
assert.ok(unfolded.includes('DTSTART:20261201T230000'));       // bedtime 23:00
assert.ok(unfolded.includes('DTSTART:20261201T223000'));       // get the bedroom ready, 30 min before bed
assert.strictEqual(count(/TRIGGER:PT0M/g), 8);
assert.ok(/^[\x00-\x7F]*$/.test(ics), 'ASCII only, so line folding by characters is safe');                 // every alert fires at its step
assert.ok(unfolded.includes('DTSTAMP:20261129T120000Z'));
assert.ok(unfolded.includes("Keep a steady wake time\\, weekends included")); // commas escaped
assert.ok(!/DESCRIPTION:[^\r]*[^\\],/.test(unfolded), 'every comma escaped');
const seq = d => Number(toICS(plan(t(7), 8), d, d).match(/SEQUENCE:(\d+)/)[1]);
assert.ok(seq(new Date(Date.UTC(2026, 11, 2))) > seq(new Date(Date.UTC(2026, 11, 1))), 'later download, higher SEQUENCE');
assert.ok(seq(new Date(Date.UTC(2100, 0, 1))) < 2 ** 31, 'SEQUENCE fits the iCalendar integer limit');
const chosenICS = toICS(plan(t(7), 8), new Date(2026, 11, 1), new Date(), ['dim', 'bed', 'bed', 'unknown']);
assert.strictEqual((chosenICS.match(/BEGIN:VEVENT/g) || []).length, 2);
assert.ok(chosenICS.includes('sleep-schedule-dim@health-optimizer'));
assert.ok(chosenICS.includes('sleep-schedule-bed@health-optimizer'));
assert.ok(!chosenICS.includes('sleep-schedule-coffee@health-optimizer'));
assert.ok(!toICS(p, new Date(), new Date(), []).includes('BEGIN:VEVENT'));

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

// A week means seven calendar mornings, including gaps, leap days, month and DST boundaries.
const sparse = [night('2026-11-23', t(23), t(7)), night('2026-11-29', t(23), t(7, 30)), night('2026-11-01', t(23), t(6))];
const week = weekNights(sparse, '2026-11-29');
assert.deepStrictEqual(week.map(d => d.date), ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']);
assert.strictEqual(week.filter(d => d.night).length, 2);
assert.strictEqual(week[1].night, null);
assert.strictEqual(weekNights([], '2024-03-01')[5].date, '2024-02-29');
assert.strictEqual(weekNights([], '2026-11-03')[0].date, '2026-10-28');
assert.strictEqual(cleanLog([night('2026-02-30', 0, 420)]).length, 0);
assert.strictEqual(cleanLog([night('2026-11-29', 0, 420), night('2026-11-29', 0, 430)])[0].wake, 430);

console.log('all tests passed');
