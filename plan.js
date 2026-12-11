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

function planFromBedtime(bed, hoursInBed) {
  return plan(wrap(bed + hoursInBed * 60), hoursInBed);
}

// The day's steps in order, starting at waking.
function schedule(p) {
  return [
    { key: 'daylight', time: p.wake, prefix: '', anchor: 'regularity', title: 'Wake up & find daylight', phase: 'start', kind: 'Anchor',
      basis: 'Your planned wake time starts the daily timeline.',
      text: 'Keep a steady wake time, weekends included. Get outside in daylight soon after waking, when daylight is available.' },
    { key: 'preworkout', time: p.preworkout, prefix: 'by ', anchor: 'caffeine', title: 'Stop high-dose caffeine', phase: 'start', kind: 'Estimate',
      basis: 'An average cutoff of 13.2 hours before bed, rounded earlier to 5 minutes. Individual responses vary.',
      text: 'Finish pre-workout drinks (about 217 mg of caffeine) or anything as strong by this time. Stop earlier if caffeine affects your sleep.' },
    { key: 'midday', time: p.midday, prefix: 'around ', anchor: 'daylight', title: 'Step outside again', phase: 'day', kind: 'Flexible',
      basis: 'Placed halfway between waking and dimming the lights for convenience. This exact time is not a research finding.',
      text: 'Take another daylight break outside. Choose a time that works for your day.' },
    { key: 'coffee', time: p.coffee, prefix: 'by ', anchor: 'caffeine', title: 'Finish your coffee', phase: 'day', kind: 'Estimate',
      basis: 'An average cutoff of 8.8 hours before bed, rounded earlier to 5 minutes. It is a starting point, not a personalized caffeine measurement.',
      text: 'Finish your last typical cup (about 107 mg of caffeine) by this time. Stop earlier if caffeine keeps you up.' },
    { key: 'meal', time: p.meal, prefix: 'by ', anchor: 'meals', title: 'Finish your last meal', phase: 'evening', kind: 'Guidance',
      basis: 'This plan uses the earlier end of the 2 to 3 hour window: 3 hours before bed.',
      text: 'Finish your last meal before the evening wind-down. Eating later is linked to waking more in the night and to acid reflux.' },
    { key: 'dim', time: p.dim, prefix: 'from ', anchor: 'light', title: 'Dim the lights', phase: 'evening', kind: 'Guidance',
      basis: 'The light guidance starts 3 hours before your planned bedtime.',
      text: 'Switch to dim, warm lamps and turn screen brightness down until bedtime.' },
    { key: 'bedroom', time: p.ready, prefix: 'around ', anchor: 'room', title: 'Prepare your bedroom', phase: 'evening', kind: 'Flexible',
      basis: 'Placed 30 minutes before bed as a practical reminder. This exact timing is a product choice.',
      text: 'Keep it from getting hot, with bedding that keeps you comfortably warm. Make it dark and quiet too.' },
    { key: 'bed', time: p.bed, prefix: '', anchor: 'duration', title: 'Head to bed', phase: 'evening', kind: 'Anchor',
      basis: 'Your bedtime and wake time are spaced by your chosen time in bed.',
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

// Keep marker labels in time order, with short leaders to their exact axis anchors.
// Two passes separate nearby labels without moving the proportional time markers.
function layoutTimelineMarkers(markers, width, gap = 6) {
  if (!markers.length || width <= 0) return [];
  const spacing = Math.min(gap, width / (markers.length * 4));
  const sizes = markers.map(m => m.label.length > 1 ? 34 : 24);
  const scale = Math.min(1, (width - spacing * (markers.length - 1)) / sizes.reduce((a, b) => a + b, 0));
  const placed = markers.map((marker, i) => {
    const size = sizes[i] * scale, anchor = marker.at * width;
    return { ...marker, anchor, width: size, left: Math.max(0, Math.min(width - size, anchor - size / 2)) };
  });
  for (let i = placed.length - 2; i >= 0; i--) {
    placed[i].left = Math.min(placed[i].left, placed[i + 1].left - spacing - placed[i].width);
  }
  for (let i = 0; i < placed.length; i++) {
    placed[i].left = Math.max(placed[i].left, i ? placed[i - 1].left + placed[i - 1].width + spacing : 0);
  }
  return placed;
}

if (typeof module !== 'undefined') module.exports = { plan, planFromBedtime, schedule, groupSchedule, dayState, dayTimeline, layoutTimelineMarkers, BED_OPTIONS };
