// Run: node test.js
const assert = require('assert');
const { plan, planFromBedtime, schedule, groupSchedule, dayState, dayTimeline, layoutTimelineMarkers } = require('./plan.js');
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

// Planning from bedtime gives the same schedule as entering the resulting wake time.
assert.deepStrictEqual(planFromBedtime(t(22, 30), 8), plan(t(6, 30), 8));
assert.deepStrictEqual(planFromBedtime(t(2, 30), 7), plan(t(9, 30), 7));
assert.deepStrictEqual(planFromBedtime(t(16, 30), 7.5), plan(t(0), 7.5));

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
// Numbered labels stay chronological, readable, and inside the fixed axis even
// when exact event times cluster or two actions share a marker.
for (const width of [160, 240, 273, 343, 720, 992, 1440]) {
  for (const wake of [0, t(7), t(14, 30)]) for (const hours of [7, 7.5, 8, 8.5, 9]) {
    const model = dayTimeline(plan(wake, hours), 0);
    const markers = groupSchedule(plan(wake, hours)).map(g => ({
      id: g.id, at: model.steps.find(s => s.key === g.id).at,
      label: g.steps.map(s => model.steps.findIndex(step => step.key === s.key) + 1).join('+'),
    }));
    const layout = layoutTimelineMarkers(markers, width);
    assert.strictEqual(layout.length, 7);
    assert.deepStrictEqual(layout.map(m => m.id), markers.map(m => m.id));
    layout.forEach((marker, i) => {
      assert.ok(marker.left >= -0.001 && marker.left + marker.width <= width + 0.001);
      assert.strictEqual(marker.anchor, markers[i].at * width);
      if (i) assert.ok(layout[i - 1].left + layout[i - 1].width < marker.left, 'marker labels overlap');
    });
    assert.strictEqual(layout[0].anchor, 0);
    assert.strictEqual(layout.at(-1).anchor, width);
    assert.strictEqual(layout.find(m => m.id === 'meal').label, '5+6');
  }
}
assert.deepStrictEqual(layoutTimelineMarkers([], 343), []);
assert.deepStrictEqual(layoutTimelineMarkers([{ at: 0, label: '1' }], 0), []);

console.log('all tests passed');
