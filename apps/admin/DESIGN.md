# Admin design rules

The Mise design system is the source. These rules pin down the parts Mise leaves open for the admin dashboard. If a rule here conflicts with Mise tokens, the tokens win.

## Files

- `styles/tokens.css` is generated from Mise `tokens.json`. Never type a raw colour, radius or font size in a component.
- `styles/mise.css` is Mise `components/bundle.css`, unchanged except the Google Fonts import, which moved to `app/layout.tsx`.
- `styles/app.css` holds the admin layer. Every class there starts with `a-`.

## Grid

- Layout snaps to an 8px grid. Small internals (icon to label, chip padding) may use 4px steps.
- Allowed gaps and paddings are the Mise spacing tokens only: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Sidebar is 264px wide, or 80px collapsed. The top bar is 64px tall.
- Page padding is 32px on desktop and 16px under 720px. Content stops at 1440px.
- Pages use a 12-column grid with a 24px gutter. Cards span 3, 4, 6, 8 or 12 columns. Under 1100px everything spans 12.
- Sections inside a page sit 32px apart. Cards inside a grid sit 24px apart.

## Sizes

| Thing | Size |
|---|---|
| Buttons, inputs, selects, chips and segmented controls in the admin | 40px |
| Icon buttons | 40 × 40 |
| Compact row actions inside tables | 32px |
| Table rows | 56px minimum |
| Nav items | 40px |
| Icons | 20px in nav and buttons, 16px inside pills and compact buttons |
| Card padding | 24px |
| Dialog padding | 32px, width 560px, or 720px for wide forms |

## Type

- Headlines: Season Mix serif, 34/40 at 500. Page titles, greetings and the sign-in and landing headlines use it. Nothing else does.
- Card title: 16/24 at 500, Haffer XH.
- Stat label: 13/18 at 500, muted, sentence case. Stat value: 30/36 at 500, tabular figures.
- Body: 14/20 in tables and forms, 16/25 for running text.
- Table headers: 13/16 at 500, muted, sentence case.
- Numbers always use Haffer XH with tabular figures, never the serif.

## Colour

- Evening is the default theme. Daylight is the alternative.
- Base is neutral: near-black or white surfaces, grey charts. Colour is a signal, not a fill.
- Accent is lassi rose (`--accent`). It marks the active nav item, the current point on a chart, the busiest cell, the top row, focus rings and counts.
- Food tints carry categories: rose, sky, chutney mint, saffron and plum. Payment methods always map QR, cash, card and credit to them in that order.
- Primary buttons are ink filled. There is one per view.
- Status uses Mise `m-status` with a word every time.
- Money that is owed and late is `danger` text. Money that arrived is `success` text.
- Brand panels on the landing and sign-in pages are monochrome with the food line-drawing pattern at `--pattern-opacity` (2%).

## Charts

- Line and area charts have a y axis with rounded rupee ticks (k, L, Cr), dashed gridlines, a crosshair, a tooltip and a date pill on hover. Arrow keys step through points.
- The previous period is a dashed grey line. The current one is solid ink with a rose dot.
- Bars show a comparison as a darker shadow behind the bar. The highlighted bar is rose.
- Ranked lists use dotted bars. Shares use segmented bars with a percentage over each part.
- Time-of-week patterns use the heatmap. Its busiest cell is rose.

## Shape and elevation

- Cards and panels: `radius-md` and `shadow-1`.
- Dialogs, popovers and toasts: `radius-lg` or pill, `shadow-2`.
- Controls: pill. Inputs and selects: `radius-sm`.

## Interaction

- Every interactive element shows `focus-ring` on keyboard focus.
- Every press scales to .97 over `--dur-tap`.
- Dialogs use the native `<dialog>` element, so focus is trapped and Escape closes.
- `Ctrl K` or `/` opens the jump menu. `[` collapses the sidebar.
- Work screens use state colour only. No tilt and no decorative motion, per the Mise expression table.

## Copy

- Buttons are a verb and its object: "Record payment", "Invite person". Never "Submit" or "OK".
- Toasts use the past tense: "Table 7 opened."
- Empty states say the situation, what will appear and how, and give at most one action.
