# Blueprint Renaissance visual review

All screens use the same fictional planner at 10 a.m. on Wednesday, December 9. The images come from Chromium with touch emulation and reduced motion. They show layout and content. Physical display colors, Pencil latency and haptic feel still need hardware checks.

## Today on a phone

| Before | After |
| --- | --- |
| ![Previous phone view](phone-before.jpg) | ![Priorities and next event visible together](phone-after.jpg) |

At 390 × 844 the earlier dashboard put the first priority just above the dock. The revised dashboard shows three priorities and the schedule. The marker beside Design review identifies the next event. A saved order still takes precedence.

## iPad touch layout

The first pass left an empty area beneath Top Priorities and placed the last card at the lower edge of the viewport. The second row now pairs Projects and Habits. The floating dock stays available.

| Before the grid adjustment | After the grid adjustment |
| --- | --- |
| ![Early landscape layout](ipad-first-pass.jpg) | ![Landscape with four paired cards](ipad-landscape.jpg) |

<details>
<summary>Portrait at 834 × 1194</summary>

![Portrait with the touch dock](ipad-portrait.jpg)

</details>

## Tablet browser with sidebar

This comparison uses the original application and the final redesign at 1194 × 834. The browser presents a desktop sidebar. The iPad examples above use a simulated touch platform to select the device-specific layout.

| Before | After |
| --- | --- |
| ![Previous browser layout](tablet-before.jpg) | ![Revised browser layout](tablet-after.jpg) |

## Progress and personalization

| Four weeks of progress | Environment picker |
| --- | --- |
| ![Task counts and habit checks](history.jpg) | ![Five environment choices](environments.jpg) |

The ring shows two completions across six items today. The weekly result shows one of three tasks complete. Habit checks have their own column. A task scheduled and due in the same week counts once toward its weekly commitments.

| Forest week | Weekly review | Dark project |
| --- | --- | --- |
| ![Calendar and weekly focus](week.jpg) | ![Draft task and habit completion](report.jpg) | ![Dark project with empty notebook](project.jpg) |

## The design decision

| Porcelain | Ledger |
| --- | --- |
| ![Porcelain design study](soft-study.jpg) | ![Ledger design study](ruled-study.jpg) |

Porcelain kept headings easy to scan alongside small dates. Ledger’s lines competed with the schedule dividers at phone width. The selected direction keeps Porcelain’s quiet surfaces, gives headings a common typeface and draws a different scene for each environment.

The [initial design run](https://github.com/jgoldslice/dc_64_33/actions/runs/49165432686) captured the original application and both studies. The [first iPad pass](https://github.com/jgoldslice/dc_64_33/actions/runs/49167293340) exposed the unused space. The [revised run](https://github.com/jgoldslice/dc_64_33/actions/runs/49169288810) captured the final layouts. Run `npx playwright test tests/renaissance-preview.spec.cjs` in a configured checkout to write new JPEGs in the Playwright output directory.
