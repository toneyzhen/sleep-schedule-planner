# Sleep Schedule Planner

Plan a daily sleep window and follow the next action on a simple timeline. Part of [Health Optimizer](https://toneyzhen.github.io/health-optimizer/).

**Use it:** open `index.html` in a browser. No install, build, server, or account is needed.

## Daily plan

The sleep summary shows bedtime, wake time, and their weekdays. Open **Edit sleep times** to choose either wake time or bedtime and 7–9 hours in bed. The planner calculates the other time and saves valid changes automatically. The last valid schedule stays visible while you enter a time.

All eight habits are always displayed: waking and daylight, high-dose caffeine, an outdoor break, coffee, the last meal, dimming the lights, bedroom preparation, and bedtime. There is no customization or hidden-habit setting. Previous habit-visibility preferences are ignored.

## Wake-to-bed timeline

The horizontal axis always starts at the planned wake time and ends at bedtime. With a 7 AM wake time and 11 PM bedtime, those bounds stay fixed throughout the day. The elapsed fill and current-time marker move along that axis; the scale never follows the current time.

Every habit has a card in a chronological grid inside the timeline: four columns on desktop and two on phones. The bar emphasizes Now and Next. Hover or focus a card to show its time at the matching tick when it fits beside Next. Meal and dim-light cards remain separate and share a tick. Select any card for its guidance, expandable timing explanation, and source. The next action shows the time and countdown, with separate instructions under one clock time when steps coincide. Past actions stay visible with quieter styling.

After bedtime, the fill stays at the end and the interface identifies the planned rest window and the next wake time. At waking it starts a new day on the same wake-to-bed scale. On an overnight timeline, both ends and the hours after midnight have weekday labels.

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

**Product choices:** the outdoor break sits halfway between waking and dimming the lights; bedroom preparation sits 30 minutes before bed. Their exact placement is flexible and labeled in the interface. The wake-to-bed line represents proportional time; cards read in time order across each row and then down.

The values live in `plan.js`; update them there if the cited guidance changes.

## Files and checks

Run `node version-assets.js` after changing the CSS or browser scripts. The script updates their versioned URLs in `index.html`. CI checks that the URLs match the assets.

- `index.html`: document structure, daily plan, and guidance popup.
- `style.css`: responsive layout, readable typography, focus states, and reduced-motion support.
- `page.js`: timeline rendering, guidance interactions, and saved sleep times.
- `plan.js`: calculations, simultaneous steps, next-up state, and fixed timeline bounds.
- `test.js`: run `node test.js`. Also run `node --check page.js`.

General information, not medical advice.
