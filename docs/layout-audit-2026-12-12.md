# Parliamo layout audit · 12 December 2026

The previous release used different page widths for the brand, tools menu, study content and footer. Isolated pages often fit the viewport while their columns moved, individual words clipped or the newly selected task opened below the screen. The review compared that release (3fe9bba) with the revised daily app. Three reviewers worked independently on learning, vocabulary and study tools. A second visual review inspected the combined interface.

## Measured changes

Measurements below are CSS pixels. Coordinates describe the same viewport, language, route and learner state before and after. The desktop browser reserved a scrollbar gutter.

| Screen and condition | Previous release | Revised interface |
| --- | --- | --- |
| Today, 1440 wide | The wordmark, tools menu, content and footer started at 73, 149, 221 and 156 | All four start at 137. Profile forms and individual study sheets retain a narrower reading width. |
| Navigation, 1024 wide | Two header rows occupied 132 vertically | One 86-pixel header row holds the brand, destinations and language controls. |
| Daily session, Italian, 390 wide | Six stage controls occupied 407. The focused activity heading sat at y=1033 in an 844-high viewport. | All six controls occupy 238. The selected activity opens at y=48. |
| Grammar, 320 wide | Adjacent numbered exercise buttons overlapped by 4 | Four columns have 8-pixel gaps and targets at least 44 high. Enlarging the text reflows the buttons. |
| Chapter directory, Italian, 390 wide | The first chapter card occupied 432 vertically | The card occupies 289. Its button opens the underlying progress detail. |
| Word Quest, Italian, 861 wide | Challenge descriptions differed in height by 27. Opening a word shifted its translation column by 16. | Both differences measure zero. Opening the second card keeps its original place in the grid. |
| Round results, 320 wide | Mixed outcomes started up to 72 apart horizontally | All statuses share a column. At doubled text size, the vocabulary statistics also share a baseline. |
| Companion, 390 wide | Following the link to physical page 135 focused a heading at y=1193 | The heading opens at y=24, and the page index scrolls its selected row into view. The source picker also shows the full source title at 320. |
| Study plan, 912 wide | Each digit of the selected 30-minute duration occupied a separate line | The digits share one line. The duration grid changes column count with available space. |
| Saved review, narrow phones | The last accent keys extended beyond the screen | The keys wrap, keeping every character reachable. |
| Oral practice, phone and tablet | Consecutive rows were separated by 68 | Rows are separated by 20. Tablet layouts use two columns where space permits. |

[Compare the desktop header, study-plan buttons and phone receipt](layout-audit-2026-12-12.webp).

## What the reviewers exercised

The final shared matrix passed all **2,660 observations**. Chromium passed 1,976 at the normal text size and 228 at doubled text size. Firefox and WebKit passed 228 each. The normal-size Chromium baseline failed the common-edge check in every observation. It also recorded 30 observations with split durations, six with offscreen accent keys and two with overlapping exercise buttons. The feature checks below overlap that matrix and have separate counts.

| Test | Coverage |
| --- | --- |
| Shared layout | 37 route states and the expanded tools menu in both languages, including course and chapter details, study plan, lesson, saved review, diagnostics, library and profile. Chromium exercised 26 widths from 320 to 1920, including adjacent pixels around layout changes. The 820-wide case used a landscape viewport. |
| Other rendering engines | The same 38 states in both languages at 320, 879 and 1440 in Firefox and WebKit. |
| Enlarged text | The same states and languages at 320, 768 and 1440 in Chromium with the computed text size doubled. The normal text size was restored between measurements. |
| Learning | 168 route observations, 220 expanded and active states, and 38 geometry checks for grammar exercise targets. Includes six daily stages, corrections, feedback, programme comparison, chapter progress and saved drafts. |
| Word Quest | 406 render observations across the three engines, six keyboard journeys and 38 functional checks. Includes a populated collection, due words, typing, assisted answers, tile practice, pause, reload and mixed outcomes. |
| Study tools | 480 cases across list, detail, focus, landscape, zoom and engine checks. Another 48 functional checks exercised search, chapter vocabulary, diagnostics, weekly reports and the review queue. |

The shared check compares content edges, measures adjacent controls for intersection, checks navigation target dimensions, reads text ranges for split durations and identifies offscreen controls. It uses isolated synthetic progress and blocks remote writes. The feature reviewers also inspected screenshots. The final visual review found the split study-plan digits and the tools menu’s distracting hover texture.

Run the shared checks against a built local portal with the commands below. Browser tooling uses the repository’s browser-view installation. Full per-route JSON is written under the chosen report directory.

```sh
PARLIAMO_URL=http://127.0.0.1:5272 node --experimental-strip-types scripts/audit_layout_alignment.mjs
LAYOUT_STRESS=1 LAYOUT_REPORT_DIR=work/layout-redline/text node --experimental-strip-types scripts/audit_layout_alignment.mjs
LAYOUT_ENGINE=webkit LAYOUT_SMOKE=1 node --experimental-strip-types scripts/audit_layout_alignment.mjs
LAYOUT_ENGINE=firefox LAYOUT_SMOKE=1 node --experimental-strip-types scripts/audit_layout_alignment.mjs
```

These results cover the maintained daily app, representative saved records and the tested browser engines. Physical devices, native picker popups, screen-reader speech and every possible combination of learner history remain outside the measured coverage.
