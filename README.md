# Sleep Schedule Planner

Enter your wake time and get a daily sleep schedule: when to get daylight, your last high-dose caffeine and coffee, when to dim the lights, when to get the bedroom ready, and bedtime. A 24-hour timeline shows the day at a glance. One button downloads daily calendar reminders (`.ics`) for Google, Apple or Outlook Calendar.

The sleep log records when you actually went to bed and woke up, and shows how steady your wake time was over your last 7 logged nights. It is stored in this browser only.

Part of [Health Optimizer](https://toneyzhen.github.io/health-optimizer/), the tool for the Sleep pillar.

**Use it:** open `index.html` in a browser. No install, no server, no build. Your last inputs are remembered in this browser only.

## Where the numbers come from

Every number comes from the [Health Optimizer Sleep page](https://toneyzhen.github.io/health-optimizer/sleep.html), which cites its sources:

| Rule | Number | Source |
|------|--------|--------|
| Time in bed | 7–9 h options; 7+ h of sleep for adults | Watson 2015 (AASM/SRS consensus) |
| Last coffee | 8.8 h before bed (typical cup, about 107 mg) | Gardiner 2023 (meta-analysis) |
| Last high-dose caffeine | 13.2 h before bed (pre-workout serving, about 217 mg) | Gardiner 2023 |
| Dim the lights | 3 h before bed | Brown 2022 (expert consensus) |

Cutoffs are rounded **earlier** to the nearest 5 minutes, never later.

The numbers are copied into `plan.js`, not loaded from the hub. If the Sleep page changes a number, change it in `plan.js` too.

Not from research: "Get the bedroom ready" comes 30 minutes before bed (`READY_MIN` in `plan.js`). The bedroom advice itself is from the Sleep page.

## Files

- `plan.js`: the schedule math and calendar file. All numbers live at the top.
- `index.html`: the page.
- `test.js`: run `node test.js` after changing `plan.js`. GitHub runs it on every push too.

## Design

Same palette and fonts as Health Optimizer (dark black-and-gold, Inter and JetBrains Mono). The timeline uses one gold hue from light to dark, checked for contrast against the card background. The colors are copied into `index.html`, not linked, so a change to the hub can't break this tool.

General information, not medical advice.
