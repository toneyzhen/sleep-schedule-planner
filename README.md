# Sleep Schedule Planner

Plan a daily sleep window, see the next action, choose calendar reminders, and keep a local sleep journal. Part of [Health Optimizer](https://toneyzhen.github.io/health-optimizer/).

**Use it:** open `index.html` in a browser. No install, build, server, or account is needed.

## Daily plan

The sleep window shows bedtime, wake time, and their dates. Choose a wake time and 7–9 hours in bed. Valid plans are saved automatically. On a return visit, the sleep-time controls start collapsed under **Edit sleep times**.

**Customize habits** and **Calendar reminders** sit directly below the sleep window on every screen size. Customization changes the plan immediately, confirms the changed action and time, and offers a full schedule preview. Its confirmation and Done button stay visible while the options scroll on smaller screens.

The default schedule has waking, the coffee cutoff, dimming the lights, and bedtime. Optional habits add high-dose caffeine, a last-meal cutoff, an outdoor break, or bedroom preparation. Actions at the same time share a row. Each row expands in place for guidance, assumptions, and source links.

The next-up card includes the actual instruction. During the planned rest window it identifies the window without claiming the person is asleep.

## Evening timeline

The same graphic works on phones and desktops. It starts at dimming the lights, marks bedtime at the boundary between winding down and rest, and ends at the next wake time. Segment widths are proportional to clock minutes: three hours of winding down plus the chosen time in bed.

Select **Dim lights**, **Bedtime**, or **Wake up** to inspect its instruction. Times, boundary position, durations, and dates update with the sleep plan. A green marker appears when the current clock time falls within the displayed window; otherwise the graphic shows how long until winding down starts. Overnight and daytime rest schedules are supported. The illustration represents the plan rather than local sunrise, sunset, or measured sleep.

## Calendar reminders

Adding a habit only shows it in the plan. Calendar choices are separate and marked in the agenda as **Export selected**; those badges describe the next calendar file, not active notifications.

The default export contains two reminders: dimming the lights and bedtime. Preview and select reminders before downloading. Only selected, enabled actions enter the `.ics` file. Events repeat daily from tomorrow, follow local clock time, show as free, and contain an alert at the event time.

Import the file into a calendar to activate alerts. Calendar clients handle re-imports differently: **remove old repeating series before importing a changed schedule**, including reminders you have deselected here. Stable event IDs and increasing sequence numbers are retained for clients that support updating imports.

## Sleep journal

Open **Journal** in the persistent navigation or use `#journal`.

The empty journal contains the entry form without blank charts or zero statistics. Actual bedtime and wake time start blank. **Use planned times** fills them only after an explicit action; saving remains a separate confirmation.

One recorded morning shows a factual summary. Two or more mornings in the past seven calendar days reveal the wake-time chart and summary statistics. Missing mornings stay as gaps. Tap or click a dot for its date, exact wake time, and signed difference from the current target. Keyboard users can focus the chart and use Left, Right, Home, or End to inspect points. SVG text renders at its intended size instead of shrinking a desktop chart onto phones.

There is one entry per morning date. Edit or select a saved date to load it; saving replaces that morning's entry. Delete offers a visible undo. Restoring a different deleted entry preserves an unfinished draft. Older entries remain in history.

Plans, habit choices, calendar choices, and journal entries stay in this browser's local storage. Existing `sleep-plan`, `sleep-preferences`, and `sleep-log` data are preserved. Clearing browser data erases them. Calculation works when storage is blocked; journal changes then last only for the open page, with a visible message.

## Timing and sources

The [Health Optimizer Sleep page](https://toneyzhen.github.io/health-optimizer/sleep.html) cites the underlying guidance. These are starting points, not personalized measurements.

| Rule | Timing in the plan | Source |
|------|--------------------|--------|
| Time in bed | 7–9 h options; allow time to fall asleep | Watson 2015 (AASM/SRS consensus: 7+ h actual sleep for adults) |
| Last coffee | 8.8 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (meta-analysis, approximately 107 mg) |
| Last high-dose caffeine | 13.2 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (approximately 217 mg) |
| Last meal | 3 h before bed, the earlier end of 2–3 h | Katz 2022 (ACG reflux guideline), Chung 2020 (student survey) |
| Dim the lights | 3 h before bed | Brown 2022 (expert consensus) |

**Product choices:** the outdoor break sits halfway between waking and dimming the lights; bedroom preparation sits 30 minutes before bed. Their exact placement is flexible and labeled in the interface. Agenda rows are evenly spaced; the evening graphic represents proportional time.

The values live in `plan.js`; update them there if the cited guidance changes.

## Files and checks

- `index.html`: document structure, plan, journal, and dialogs.
- `style.css`: responsive layout, readable typography, focus states, and reduced-motion support.
- `page.js`: rendering, navigation, preferences, chart inspection, local storage, and downloads.
- `plan.js`: calculations, grouped agenda, next-up state, evening timeline, wake differences, calendar-week data, and calendar export.
- `test.js`: run `node test.js`. Also run `node --check page.js`.

General information, not medical advice.
