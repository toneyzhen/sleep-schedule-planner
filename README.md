# Sleep Schedule Planner

A daily sleep plan with a prominent bedtime and wake time, a 24-hour rhythm dial, a next-up state, and an agenda that expands in place. Part of [Health Optimizer](https://toneyzhen.github.io/health-optimizer/).

**Use it:** open `index.html` in a browser. No install, server, build, or account is needed.

## Daily plan

Choose a wake time and 7–9 hours in bed. The sleep window updates immediately, including dates for plans that cross midnight. The dial uses a real 24-hour clock: active day, three hours of winding down, then the planned rest window. On small screens, a compact proportional strip replaces the dial.

The default agenda has four moments: waking, the coffee cutoff, dimming the lights, and bedtime. Optional habits add high-dose caffeine, the last meal, another outdoor break, or bedroom preparation. Simultaneous actions share one agenda row, with individual explanations and source links inside.

The next-up card follows the local clock and selected habits. During the planned rest window it says so explicitly; it never claims the user is actually asleep.

## Calendar reminders

Choose reminders in a preview before downloading. The default is two: dimming the lights and bedtime. Only selected, enabled reminders enter the `.ics` file. Events repeat daily from tomorrow, follow local clock time, show as free, and contain an alert at the event time.

Import the file with your calendar's import option. Calendar clients handle re-imports differently: **remove old repeating series before importing a changed schedule**, including reminders you have deselected here. Stable event IDs and increasing sequence numbers are retained for clients that support updating imports.

## Sleep journal

Open **Sleep journal** in the persistent navigation, or use the `#journal` link.

Actual bedtime and wake time start blank. **Use planned times** fills them only after an explicit action; saving is a separate confirmation. There is one entry per morning date. Selecting an existing date or choosing Edit loads that entry; saving replaces it. Delete has a visible undo action.

The chart shows the past seven calendar mornings against the current wake target. Missing mornings remain gaps. One entry is described as one observation, not a consistency pattern. The summary distinguishes time in bed from sleep duration. Older entries remain in the history.

Plans, habit choices, reminder choices, and journal entries stay in local browser storage. Existing `sleep-plan` and `sleep-log` data from the earlier version are preserved. Clearing browser data erases them. Calculation still works when storage is blocked; journal changes then last only for the open page.

## Timing and sources

The [Health Optimizer Sleep page](https://toneyzhen.github.io/health-optimizer/sleep.html) cites the underlying guidance. These are starting points, not personalized measurements.

| Rule | Timing in the plan | Source |
|------|--------------------|--------|
| Time in bed | 7–9 h options; allow time to fall asleep | Watson 2015 (AASM/SRS consensus: 7+ h actual sleep for adults) |
| Last coffee | 8.8 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (meta-analysis, approximately 107 mg) |
| Last high-dose caffeine | 13.2 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (approximately 217 mg) |
| Last meal | 3 h before bed, the earlier end of 2–3 h | Katz 2022 (ACG reflux guideline), Chung 2020 (student survey) |
| Dim the lights | 3 h before bed | Brown 2022 (expert consensus) |

**Product choices:** the outdoor break sits halfway between waking and dimming the lights; bedroom preparation sits 30 minutes before bed. Their exact placement is flexible and is labeled as such in the interface. The agenda has equal row spacing; only the dial and small-screen strip imply a proportional time scale.

The source values live in `plan.js`; update them there if the cited guidance changes.

## Files and checks

- `index.html`: document structure and the reminder dialog.
- `style.css`: responsive day-to-night design, focus states, and reduced-motion support.
- `page.js`: rendering, navigation, preferences, local journal storage, and downloads.
- `plan.js`: schedule calculations, grouped agenda, next-up state, calendar-week data, and calendar export.
- `test.js`: run `node test.js`. Also run `node --check page.js`.

General information, not medical advice.
