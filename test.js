// Run: node test.js
const assert = require('assert');
const { plan, schedule, groupSchedule, dayState, dayTimeline, layoutTimeline } = require('./plan.js');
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

console.log('all tests passed');
