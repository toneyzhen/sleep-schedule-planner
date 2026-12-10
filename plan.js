// Sleep schedule math. Times are minutes after midnight (0-1439).
// Every health number comes from the Health Optimizer Sleep page, which cites its sources:
// https://toneyzhen.github.io/health-optimizer/sleep.html
// If that page changes a number, change it here too.
const DAY = 1440;
const COFFEE_HOURS = 8.8;      // typical coffee, 107 mg per 250 mL: finish 8.8 h before bed (Gardiner 2023)
const PREWORKOUT_HOURS = 13.2; // standard pre-workout serving, 217.5 mg: 13.2 h before bed (Gardiner 2023)
const DIM_HOURS = 3;           // keep light dim from 3 h before bed (Brown 2022)
const MEAL_HOURS = 3;          // last meal 2-3 h before bed (Katz 2022, Chung 2020); the earlier end, like the other cutoffs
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
    meal: wrap(bed - MEAL_HOURS * 60),
    // not research: "keep your days bright" placed halfway between waking and dimming the lights
    midday: wrap(wake + floor5(wrap(bed - DIM_HOURS * 60 - wake) / 2)),
    coffee: wrap(floor5(bed - COFFEE_HOURS * 60)),
    preworkout: wrap(floor5(bed - PREWORKOUT_HOURS * 60)),
  };
}

// The day's steps in order, starting at waking.
function schedule(p) {
  return [
    { key: 'daylight', time: p.wake, prefix: '', anchor: 'regularity', title: 'Wake up & find daylight', phase: 'start', kind: 'Anchor',
      basis: 'Your chosen wake time is the anchor for this daily plan.',
      text: 'Keep a steady wake time, weekends included. Get outside in daylight soon after waking, when daylight is available.' },
    { key: 'preworkout', time: p.preworkout, prefix: 'by ', anchor: 'caffeine', title: 'Last high-dose caffeine', phase: 'start', kind: 'Estimate',
      basis: 'An average cutoff of 13.2 hours before bed, rounded earlier to 5 minutes. Individual responses vary.',
      text: 'For a pre-workout drink (about 217 mg of caffeine) or anything as strong. This suggested cutoff is an estimate, not an exact deadline for everyone.' },
    { key: 'midday', time: p.midday, prefix: 'around ', anchor: 'daylight', title: 'Step outside again', phase: 'day', kind: 'Flexible',
      basis: 'Placed halfway between waking and dimming the lights for convenience. This exact time is not a research finding.',
      text: 'Keep your days bright, with daylight as the first choice. Move this outdoor break to a time that works for you.' },
    { key: 'coffee', time: p.coffee, prefix: 'by ', anchor: 'caffeine', title: 'Your last coffee', phase: 'day', kind: 'Estimate',
      basis: 'An average cutoff of 8.8 hours before bed, rounded earlier to 5 minutes. It is a starting point, not a personalized caffeine measurement.',
      text: 'Finish a typical cup (about 107 mg of caffeine) about 9 hours before bed. This is an average: if caffeine keeps you up, stop earlier.' },
    { key: 'meal', time: p.meal, prefix: 'by ', anchor: 'meals', title: 'Finish your last meal', phase: 'evening', kind: 'Guidance',
      basis: 'This plan uses the earlier end of the 2 to 3 hour window: 3 hours before bed.',
      text: 'Finish eating 2 to 3 hours before bed. Eating later is linked to waking up more in the night, and to acid reflux.' },
    { key: 'dim', time: p.dim, prefix: 'from ', anchor: 'light', title: 'Dim the lights', phase: 'evening', kind: 'Guidance',
      basis: 'The light guidance starts 3 hours before your planned bedtime.',
      text: 'Switch to dim, warm lamps and turn screen brightness down for the last 3 hours.' },
    { key: 'bedroom', time: p.ready, prefix: 'around ', anchor: 'room', title: 'Make your room restful', phase: 'evening', kind: 'Flexible',
      basis: 'Placed 30 minutes before bed as a practical reminder. This exact timing is a product choice.',
      text: 'Keep it from getting hot, with bedding that keeps you comfortably warm. Make it dark and quiet too.' },
    { key: 'bed', time: p.bed, prefix: '', anchor: 'duration', title: 'Bedtime', phase: 'evening', kind: 'Anchor',
      basis: 'Calculated from your chosen wake time and time in bed. Time in bed is not the same as time asleep.',
      text: `${p.hours} hours set aside before your wake time. Allow time to fall asleep; this is a planned window, not a measure of actual sleep.` },
  ].sort((a, b) => wrap(a.time - p.wake) - wrap(b.time - p.wake));
}

// Simultaneous steps share a time marker; every habit always remains in the plan.
function groupSchedule(p) {
  return schedule(p).reduce((groups, step) => {
    const previous = groups[groups.length - 1];
    if (previous && previous.time === step.time) {
      previous.steps.push(step);
      previous.title = 'Finish dinner & dim the lights';
    } else groups.push({ id: step.key, time: step.time, phase: step.phase, title: step.title, steps: [step] });
    return groups;
  }, []);
}

// Local clock minutes, including schedules that cross midnight. "Resting" describes
// the planned window, never a claim that the person is actually asleep.
function dayState(p, now) {
  const groups = groupSchedule(p);
  const elapsed = wrap(now - p.wake);
  const resting = elapsed > wrap(p.bed - p.wake);
  const next = resting ? groups[0] : groups.find(g => wrap(g.time - p.wake) >= elapsed);
  return { groups, elapsed, resting, next, until: wrap(next.time - now) };
}

// The horizontal axis is always wake -> bed. Outside that window, progress stays
// at bedtime until the next wake time; the UI labels this as the rest window.
function dayTimeline(p, now) {
  const duration = wrap(p.bed - p.wake), elapsed = wrap(now - p.wake);
  return {
    duration, elapsed, progress: Math.min(1, elapsed / duration), resting: elapsed > duration,
    steps: schedule(p).map(s => ({ ...s, at: wrap(s.time - p.wake) / duration })),
  };
}

// Pack right-to-left so late, closely spaced steps can use earlier free space.
// Cards always contain their exact time anchor, stay inside the axis, and never
// collide. Relabel rows by their earliest step for a chronological reading order.
function layoutTimeline(steps, width, requestedWidth = 168, gap = 12) {
  const cardWidth = Math.min(width, requestedWidth), starts = [], cards = [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i], anchor = step.at * width;
    const minimum = Math.max(0, anchor - cardWidth), maximum = Math.min(anchor, width - cardWidth);
    let lane = starts.findIndex(start => Math.min(maximum, start - gap - cardWidth) >= minimum - 0.001);
    if (lane < 0) { lane = starts.length; starts.push(width + gap); }
    const left = Math.max(minimum, Math.min(maximum, starts[lane] - gap - cardWidth));
    starts[lane] = left;
    cards.push({ key: step.key, index: i, anchor, left, lane, width: cardWidth });
  }
  const lanes = [...starts.keys()].sort((a, b) => Math.min(...cards.filter(c => c.lane === a).map(c => c.index))
    - Math.min(...cards.filter(c => c.lane === b).map(c => c.index)));
  return { lanes: lanes.length, cards: cards.sort((a, b) => a.index - b.index).map(c => ({ ...c, lane: lanes.indexOf(c.lane) })) };
}

if (typeof module !== 'undefined') module.exports = { plan, schedule, groupSchedule, dayState, dayTimeline, layoutTimeline, BED_OPTIONS };
