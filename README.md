# Sleep Schedule Planner

Plan a daily sleep window and follow the next action on a simple timeline. Part of [Health Optimizer](https://toneyzhen.github.io/health-optimizer/).

**Use it:** open `index.html` in a browser. No install, build, server, or account is needed.

## Daily plan

The compact sleep summary shows bedtime, wake time, and relative dates such as Tonight and Tomorrow. Choose either wake time or bedtime and 7–9 hours in bed. The planner calculates the other time. Valid plans are saved automatically. On a return visit, the sleep-time controls start collapsed under **Edit times**.

All eight habits are always displayed: waking and daylight, high-dose caffeine, an outdoor break, coffee, the last meal, dimming the lights, bedroom preparation, and bedtime. There is no customization or hidden-habit setting. Previous habit-visibility preferences are ignored.

## Wake-to-bed timeline

The horizontal axis always starts at the planned wake time and ends at bedtime. With a 7 AM wake time and 11 PM bedtime, those bounds stay fixed throughout the day. The elapsed fill and current-time marker move along that axis; the scale never follows the current time.

Every habit has a numbered card in a chronological grid inside the timeline: four columns on desktop and two on phones. Matching numbered markers connect those cards to proportional times on the line. Short leaders keep nearby labels readable without shifting their actual times. Meal and dim-light cards remain separate and share the 5+6 marker. Select any card for its guidance, expandable timing explanation, and source. The next action, time, and countdown appear prominently above the line; its cards and marker are highlighted together. Past actions stay visible with quieter styling.

After bedtime, the fill stays at the end and the interface identifies the planned rest window and the next wake time. At waking it starts a new day on the same wake-to-bed scale. When the waking day crosses midnight, times after midnight are marked **next day** on the timeline.

Keyboard users can Tab through the cards or use Left, Right, Up, Down, Home, and End. Enter opens guidance; Escape closes it and restores focus. Click outside the popup or use its close button to dismiss it, too. Card positions stay unchanged as the clock advances.

Your sleep times stay in this browser's local storage. Calculation also works when storage is blocked.

## Timing and sources

The [Health Optimizer Sleep page](https://toneyzhen.github.io/health-optimizer/sleep.html) cites the underlying guidance. These are starting points, not personalized measurements.

| Rule | Timing in the plan | Source |
|------|--------------------|--------|
| Time in bed | 7–9 h options; allow time to fall asleep | Watson 2015 (AASM/SRS consensus: 7+ h actual sleep for adults) |
| Last coffee | 8.8 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (meta-analysis, approximately 107 mg) |
| Last high-dose caffeine | 13.2 h before bed, rounded earlier to 5 minutes | Gardiner 2023 (approximately 217 mg) |
| Last meal | 3 h before bed, the earlier end of 2–3 h | Katz 2022 (ACG reflux guideline), Chung 2020 (student survey) |
| Dim the lights | 3 h before bed | Brown 2022 (expert consensus) |

**Product choices:** the outdoor break sits halfway between waking and dimming the lights; bedroom preparation sits 30 minutes before bed. Their exact placement is flexible and labeled in the interface. The wake-to-bed line represents proportional time; numbered cards read in time order across each row and then down.

The values live in `plan.js`; update them there if the cited guidance changes.

## Files and checks

- `index.html`: document structure, daily plan, and guidance popup.
- `style.css`: responsive layout, readable typography, focus states, and reduced-motion support.
- `page.js`: timeline rendering, guidance interactions, and saved sleep times.
- `plan.js`: calculations, simultaneous steps, next-up state, fixed timeline bounds, collision-free marker labels.
- `test.js`: run `node test.js`. Also run `node --check page.js`.

General information, not medical advice.
