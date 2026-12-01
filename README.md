# Sleep Schedule Planner

Plan a daily sleep window, see the next action, choose calendar reminders, and keep a local sleep journal. Part of [Health Optimizer](https://toneyzhen.github.io/health-optimizer/).

**Use it:** open `index.html` in a browser. No install, build, server, or account is needed.

## Daily plan

The sleep window shows bedtime, wake time, and their dates. Choose a wake time and 7–9 hours in bed. Valid plans are saved automatically. On a return visit, the sleep-time controls start collapsed under **Edit sleep times**.

All eight habits are always displayed: waking and daylight, high-dose caffeine, an outdoor break, coffee, the last meal, dimming the lights, bedroom preparation, and bedtime. There is no customization or hidden-habit setting. Previous habit-visibility preferences are ignored; saved sleep times, reminder choices, and journal entries remain available.

## Wake-to-bed timeline

The horizontal axis always starts at the planned wake time and ends at bedtime. With a 7 AM wake time and 11 PM bedtime, those bounds stay fixed throughout the day. The elapsed fill and current-time marker move along that axis; the scale never follows the current time.

Every habit has a compact card connected to its true time on the line. Cards use additional rows when necessary to prevent overlap, including on phones. Meal and dim-light cards remain separate even though they share a time marker. Select a card for its full guidance, assumptions, and source. The next step is highlighted on both the line and its card; simultaneous next steps are highlighted together.

After bedtime, the fill stays at the end and the interface identifies the planned rest window and the next wake time. At waking it starts a new day on the same wake-to-bed scale. Midnight-crossing and daytime rest schedules are supported.

Keyboard users can Tab through the cards or use Left, Right, Home, and End. Enter opens guidance; Escape closes it and restores focus. Card positions stay unchanged as the clock advances.

## Calendar reminders

Calendar reminders remain selectable independently of the visible habits. All eight actions are available in the reminder preview. The default export contains two reminders: dimming the lights and bedtime. Only selected actions enter the `.ics` file. Events repeat daily from tomorrow, follow local clock time, show as free, and contain an alert at the event time.

Import the file into a calendar to activate alerts. Calendar clients handle re-imports differently: **remove old repeating series before importing a changed schedule**, including reminders you have deselected here. Stable event IDs and increasing sequence numbers are retained for clients that support updating imports.

## Sleep journal

Open **Journal** in the persistent navigation or use `#journal`.

The empty journal contains the entry form without blank charts or zero statistics. Actual bedtime and wake time start blank. **Use planned times** fills them only after an explicit action; saving remains a separate confirmation.

One recorded morning shows a factual summary. Two or more mornings in the past seven calendar days reveal the wake-time chart and summary statistics. Missing mornings stay as gaps. Tap or click a dot for its date, exact wake time, and signed difference from the current target. Keyboard users can focus the chart and use Left, Right, Home, or End to inspect points. SVG text renders at its intended size instead of shrinking a desktop chart onto phones.

There is one entry per morning date. Edit or select a saved date to load it; saving replaces that morning's entry. Delete offers a visible undo. Restoring a different deleted entry preserves an unfinished draft. Older entries remain in history.

Plans, calendar choices, and journal entries stay in this browser's local storage. Existing `sleep-plan`, `sleep-preferences`, and `sleep-log` data are preserved. Clearing browser data erases them. Calculation works when storage is blocked; journal changes then last only for the open page, with a visible message.

## Timing and sources

The [Health Optimizer Sleep page](https://toneyzhen.github.io/health-optimizer/sleep.html) cites the underlying guidance. These are starting points, not personalized measurements.

| Rule | Timing in the plan | Source |
|------|--------------------|--------|
| Time in bed | 7–9 h options; allow time to fall asleep | Watson 2015 (AASM/SRS consensus: 7+ h actual sleep for adults) |
| Last coffee | 8.8 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (meta-analysis, approximately 107 mg) |
| Last high-dose caffeine | 13.2 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (approximately 217 mg) |
| Last meal | 3 h before bed, the earlier end of 2–3 h | Katz 2022 (ACG reflux guideline), Chung 2020 (student survey) |
| Dim the lights | 3 h before bed | Brown 2022 (expert consensus) |

**Product choices:** the outdoor break sits halfway between waking and dimming the lights; bedroom preparation sits 30 minutes before bed. Their exact placement is flexible and labeled in the interface. The wake-to-bed line represents proportional time; cards use separate rows to stay readable.

The values live in `plan.js`; update them there if the cited guidance changes.

## Files and checks

- `index.html`: document structure, plan, journal, and dialogs.
- `style.css`: responsive layout, readable typography, focus states, and reduced-motion support.
- `page.js`: rendering, navigation, preferences, chart inspection, local storage, and downloads.
- `plan.js`: calculations, simultaneous steps, next-up state, fixed timeline bounds, collision-free card layout, wake differences, calendar-week data, and calendar export.
- `test.js`: run `node test.js`. Also run `node --check page.js`.

General information, not medical advice.
