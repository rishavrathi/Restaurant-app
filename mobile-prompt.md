# Build the Puzzles mobile app

You are building `apps/mobile`, the React Native Expo app for the restaurant platform in this repo. It has three views on one install: the kitchen view, the waiter view and the admin view. It must look and behave like the web dashboard in `apps/admin` that already ships, use the same data and rules, and follow the Mise design system to the letter.

Read this whole file before you write anything. Then read the files listed under "Read first". Do not skip that step. Most of what "consistent with the web" means lives in those files, not here.

## Run it end to end without stopping

This is one unattended run. Nobody is watching, and nobody will answer a question until it is over.

- Build the whole thing, start to finish, in one go: Step 1 through Step 5, the review, the fixes, the push and the PR.
- Do not stop, pause, hand back or end your turn before the PR is open. Not after a step, not after a slice, not to report progress.
- Do not ask clarifying questions, and do not ask for confirmation or approval. When something is unclear, pick the option that best fits `plan.md`, the shipped web dashboard and this file, write the choice down, and keep going.
- When something fails or blocks you, work around it, note it, and move on to the next piece. One broken piece never stops the rest.
- Put every open question, assumption, workaround and skipped item in a "Decisions and open questions" section of the PR description. Everything else waits until after the PR.
- Tell every subagent the same: finish its slice completely, ask nothing, and return only when the slice is done.

## Working rules

These come from the repo owner and override any default you have.

- Do not write comments or docstrings in code.
- Do not write tests, test files, demo blocks or scratch verification scripts.
- Do not run the test suite, linter, type checker or build after each change. Build the whole thing, then stop.
- Do not start a dev server, open a simulator, take screenshots or drive the UI to check your work.
- Build what this file says. Do not add features, screens or polish it does not name.
- Never credit an AI agent as an author or co-author. No `Co-Authored-By` trailers naming an AI, no "Generated with" lines, in any commit or PR.
- Work on a branch named `mobile-app`, never on `main`. Commit in logical steps with plain, imperative commit messages. Push the branch and open a PR to `main` when done.
- Prose in UI copy and docs: no em dashes, sentence case, plain words, verbs with objects on buttons.

## How to split the work

You are the orchestrator, running on Opus. Do the reading, Step 1 (shared packages) and the native component kit in `apps/mobile/components/` yourself, because every later screen depends on them being right.

Then hand the screens to coding subagents with the Agent tool and `model: "sonnet"`, one subagent per slice, in parallel where slices do not touch the same files:

1. Sign-in, role switcher, navigation shells, push notification setup.
2. Kitchen view.
3. Waiter view.
4. Admin: dashboard, approvals, notification centre, floor.
5. Admin: orders and bills.
6. Admin: bookings, cash shift, clearance, to pay, to collect.
7. Admin: menu, stock, purchasing.
8. Admin: reports, guests, people, audit log, settings.

Give each subagent this whole file, the list of components and core actions that already exist, the exact screens it owns, and the files it may not touch. Tell it to reuse the components and tokens and not to make new primitives. Pass the "Working rules" section to every subagent word for word.

When the coding is done, spawn one review subagent with `model: "opus"`. It reads the diff against this file and returns a ranked list of misses: rules broken, screens or web features missing, raw values in place of tokens, copy that differs from the web, prices shown to kitchen or waiter. Fix every miss it confirms, then open the PR.

## The truth about the backend

Read this twice. It decides how the app gets its data.

- `plan.md` describes a Hono API on Vercel, Neon Postgres, Neon Realtime, `packages/client`, `packages/queries`, `packages/tokens` and `packages/ui-native`. **None of these exist yet.**
- What exists:
  - `api/otp/send.ts` and `api/otp/verify.ts`: real Vercel functions that email and check a six-digit sign-in code through Resend. Deployed with the admin site.
  - `apps/admin/lib/store.ts`, `seed.ts`, `types.ts`: the web dashboard's whole data layer. It is a client-side store seeded with demo data for Puzzles, saved to `localStorage`, with every action (open table, place order, void, discount, payments, shift, clearance, stock, purchasing, payables, receivables, approvals, audit events, notices) as a plain function.
  - `packages/domain`: state machines, `computeBill`, money helpers, ids. Its `permissions.ts` still uses the spec's old eight roles.
  - `packages/db`: a Drizzle schema nobody reads yet.
- So "shared backend" means, for now, **one shared data layer package** that both the web dashboard and the mobile app import. When the real API lands, only that package's write and read functions change, and both apps get it at once.
- Data is per device until the API exists. A kitchen tablet will not see an order placed in a browser. That is accepted for this build. Do not build a fake sync server.

## Read first

In this order:

1. `plan.md`, all of it. It wins over `spec.md`. Pay attention to: Decisions, People and roles, Permission matrix, State machines, the Kitchen, Deliver food, Guest requests, Bill and payment, Approval and Cash shift flows, Design, and Phase 3 and Phase 5 to-dos.
2. `apps/admin/DESIGN.md`: the admin design rules.
3. `apps/admin/styles/tokens.css`, `apps/admin/styles/mise.css`, `apps/admin/styles/app.css`: the exact values the web uses.
4. `apps/admin/lib/types.ts`, `store.ts`, `seed.ts`, `format.ts`, `art.ts`.
5. `apps/admin/components/ui.tsx`, `bits.tsx`, `shell.tsx`, `charts.tsx`, `brand.tsx`, `pattern.tsx`.
6. Every page under `apps/admin/app/(admin)/` and `apps/admin/app/sign-in/page.tsx`. The mobile admin view rebuilds each one.
7. `packages/domain/src/*`.
8. The Mise design system artifact: https://claude.ai/artifact/Vida17N5Sjb8Bn7dMwmd9W. Read `project/README.md`, `project/tokens.json` and these component READMEs and previews: Kitchen, WaiterApp, OwnerApp, TableTile, FloorMap, Bill, Sheet, SlideAction, States, SessionCode, Motion, Voices, Button, Fields, Chips, Patterns, Booking. If you cannot open the artifact, the admin CSS files above carry the same system as shipped, and the rules below cover what the READMEs add.

## Which source wins

The Mise artifact and the shipped web disagree in places. Resolve every conflict this way, so the phone and the web look like one product:

| Topic | Use | Not |
|---|---|---|
| Colours, both themes | `apps/admin/styles/tokens.css` exactly (neutral near-black and white, lassi rose accent `#f2a7b8` dark, `#df5f7f` light) | Mise `tokens.json` warm graphite and tangerine |
| Motion curves and durations | `apps/admin/styles/mise.css`: tap 140ms, quick 200ms, base 320ms, slow 560ms, story 1000ms, and its `--ease-*` curves | The 110/180/280/520/900 values in the Motion README |
| Press scale | .97 over the tap duration, as `app.css` and `DESIGN.md` set | .96 |
| Kitchen ticket line style | `tokens.json`: 26/32 at weight 500 (plan.md says so) | The Kitchen README's 24/28 at 700 |
| Headlines | Season Mix 500, as `DESIGN.md` sets | Stack Sans Notch for headings |
| Hero numbers (one per screen) | Display voice. The web uses `m-display` for the bill total. Use Stack Sans Notch 700 if it loads, otherwise Haffer XH 500 with tabular figures | A second display element on the same screen |
| Money symbol | `रू` for NPR, `₹` for INR, from `symbolFor` and `money` in the store | Mise's `Rs` |
| Guest QR approval card, "first order goes to your server" copy | Do not build. plan.md removed QR approval | The WaiterApp README's approval card |
| Offline banner, queued and synced chips | Do not build. The product is online only | The States README offline section |
| Local calendar dates | Do not show. English and Gregorian only | Bikram Sambat dates |
| Tax lines and sync status | Do not show. Tax is out of scope | VAT rows, "tax sync" on the EOD card |
| Roles | `master_admin`, `admin`, `kitchen_admin`, `waiter` from `apps/admin/lib/types.ts` | The old roles in `packages/domain/src/permissions.ts` |

## Step 1: shared packages

Extract, do not copy. After this step the web dashboard imports from the new packages and behaves exactly as before.

### `packages/core`

- Move `apps/admin/lib/types.ts`, `seed.ts`, `store.ts`, `format.ts` and `art.ts` into `packages/core/src/`.
- Move the shared words and mappings out of `apps/admin/components/bits.tsx` and `store.ts` into core so both apps print the same copy: `stateWord`, `CATS`, the action tag labels in `TAGS`, `roleLabel`, `channelLabel`, `methodLabel`, `discountLabel`. Colours in those maps become token names (`'status-free'`, `'pop-rose'`), and each app turns a name into a value.
- Replace the direct `localStorage` calls with a storage adapter the app passes in once at start: `{ getItem, setItem }`. The web passes `localStorage`. Mobile passes `react-native-mmkv` (synchronous, so `useSyncExternalStore` keeps working). Keep `useStore`, `act`, `getState` and every exported action with the same names and signatures.
- `downloadCsv` touches the DOM. Leave it in the admin app. Mobile gets its own CSV share (see Step 5).
- `log()` writes `device: 'Web · this browser'`. Make the device label part of the adapter so mobile writes `Phone · <device model>` from `expo-device`.
- Add what the kitchen and waiter views need and the store lacks. Each is an `act(...)` action that writes an audit event the same way existing actions do, and moves states only along `packages/domain` machines:
  - `startTicket(tabId, stationId)`: every `sent` line for that station moves to `preparing`.
  - `bumpLine(tabId, lineId)`: `preparing` to `ready`.
  - `bumpTicket(tabId, stationId)`: every `preparing` line for that station to `ready`.
  - `deliverLine(tabId, lineId)`: `ready` to `served`. Update the table to `served` when every live line is served, as plan.md's table machine says.
  - Kitchen alerts: when a line is voided or changed after it reached the kitchen, record an alert on it that stays until `ackKitchenAlert(tabId, lineId)`.
  - Ticket order per station that the kitchen admin can change by hand: `moveTicket(stationId, tabId, dir)`.
  - Check `advanceLine`, `fireCourse`, `serveAllReady`, `toggleAvailable`, `logWaste`, `openTable`, `ackRequest`, `markClean`, `closeEmptyTable` first. Reuse them where they already do the job. Do not duplicate.
- Bump `STATE_VERSION` if the `State` shape changes.
- Add `@resto/core` to `transpilePackages` in `apps/admin/next.config.ts`.

### `packages/tokens`

- One TypeScript file exporting the two themes from `apps/admin/styles/tokens.css` as objects (`evening` and `daylight`), plus spacing, radii, touch sizes, motion durations and the type styles from `tokens.json` and `DESIGN.md`. Copy the values by hand or with a short script. The CSS file stays the web's source.
- Shadows: `shadow-1` is a 1px inset hairline. In React Native use `borderWidth: 1` with `borderColor: line` on cards. `shadow-2` uses React Native's `boxShadow` style string, which supports the CSS syntax on the New Architecture.

Do not create `packages/ui-native` as a separate package. Put the native Mise components in `apps/mobile/components/`. One consumer does not need a package.

## Step 2: the Expo app

- Latest stable Expo SDK with Expo Router, TypeScript, New Architecture. Read the Expo docs for the installed SDK in `node_modules` before you use an API you are unsure of. pnpm workspace member named `@resto/mobile`.
- Dependencies, and nothing else unless a feature below needs it: `expo-router`, `react-native-reanimated`, `react-native-gesture-handler`, `react-native-svg`, `lucide-react-native`, `react-native-mmkv`, `expo-font`, `expo-haptics`, `expo-device`, `expo-print`, `expo-sharing`, `expo-file-system`, `expo-notifications`, `expo-secure-store`, `react-native-safe-area-context`, `react-native-qrcode-svg`.
- `EXPO_PUBLIC_API_URL` points at the deployed admin site, so `${EXPO_PUBLIC_API_URL}/api/otp/send` reaches the same OTP functions. Add it to `.env.example`.
- App name "Puzzles". Icon and splash: the brand mark (rose `P` in a rounded square, as in `api/_email.ts`) on `#0d0d0e`.

### Fonts

- React Native cannot load `.woff2`. Convert `apps/admin/public/fonts/haffer-xh-regular.woff2`, `haffer-xh-medium.woff2` and `season-mix.woff2` to `.ttf` (fontTools `woff2.decompress` works) and put them in `apps/mobile/assets/fonts/`.
- Register separate family names per weight (`HafferXH-Regular`, `HafferXH-Medium`, `SeasonMix`) and pick the family, not `fontWeight`, in styles. Android ignores `fontWeight` on custom fonts.
- Season Mix is variable on the web. On native it renders at its default instance. Headlines use it at 34/40.
- Stack Sans Notch: download the TTF from Google Fonts if it exists there; otherwise use Haffer XH Medium for the display voice.
- Caveat Brush is not needed. The handwritten voice never appears on staff or admin surfaces.
- Every number a person acts on uses `fontVariant: ['tabular-nums']`.
- `रू` comes from the system font fallback. Do not add a Devanagari font.

## Step 3: design rules for every screen

These restate the design system for the phone. Every one applies.

### Theme

- Evening (dark) is the default. Daylight is the alternative. A toggle in the account sheet switches them and the choice persists in MMKV.
- The tenant accent in `settings.accent` replaces `accent` if set, as on the web.
- Status bar style follows the theme. Canvas colour fills behind the notch and the home indicator.
- The end-of-day summary card renders in Daylight even when the app is in Evening, as the OwnerApp README says.

### Colour

- Base is neutral. Colour is a signal, not a fill.
- `ink` on `canvas` and surfaces. `ink-muted` for metadata. `ink-faint` only for disabled text and placeholders.
- Accent marks the active tab, focus, counts, the current chart point, the busiest cell and the top row. One accent block per view.
- Primary buttons are ink filled on admin screens, as `DESIGN.md` says. One per view.
- Pop colours for chips, tags and status only. Never large fills on staff surfaces.
- Payment methods always map QR, cash, card and credit to rose, sky, mint and butter, in that order, as `DESIGN.md` says.
- Table states map to `status-*`, using `stateColor` from core. Ticket age maps to `age-fresh`, `age-warn`, `age-late`.
- State always carries a word or an icon too. Use the `statusIcon` map from `ui.tsx` with the same Lucide icons.
- Owed and late money is `danger` text. Money that arrived is `success` text.

### Type

| Style | Spec | Where |
|---|---|---|
| Headline | Season Mix 34/40, 500 (28/34 on screens narrower than 360pt) | Screen titles, greeting, sign-in |
| Display | 700, tabular | One hero per screen: bill total, KPI hero, table number in table detail |
| Card title | Haffer 16/24, 500 | Cards |
| Stat label | Haffer 13/18, 500, muted, sentence case | Stats |
| Stat value | Haffer 30/36, 500, tabular | Stats |
| Body | Haffer 14/20 in lists and forms, 16/25 for running text | |
| Label | Haffer 12/16, 500, uppercase, 0.06em tracking | Eyebrows, area names |
| Numeric | Haffer 17/22, 500, tabular | Totals, quantities, timers |
| Kitchen | Haffer 26/32, 500 | Kitchen ticket lines only |

Two voices per screen at most. Never the serif for numbers.

### Space and shape

- 4px base. Gaps and paddings only from 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.
- Phone gutter 16, or 20 on screens 390pt and wider. Card padding 20 on phones, 24 on tablets. Sections 32 apart.
- Radii: cards and tiles `radius-md` 22, sheets and dialogs `radius-lg` 32, inputs `radius-sm` 14, buttons and chips pill, kitchen tickets and tags `radius-xs` 8.
- Cards: `surface` with the `shadow-1` hairline. Floating things (sheets, toasts, a dragged ticket): `shadow-2`.

### Touch targets

| View | Minimum |
|---|---|
| Admin view | 48 for buttons and inputs, 44 absolute floor |
| Waiter view | 56 (`touch-staff`) |
| Kitchen view | 72 (`touch-kitchen`) for bump and start, 56 for everything else |

### Texture

- Grain: the noise tile at 7% (9% in Daylight) over the whole app, `mixBlendMode: 'overlay'`, `pointerEvents: 'none'`. Take the noise from `--noise` in `mise.css`, render it once to a PNG asset.
- Food line-drawing pattern at 2% only on the sign-in brand panel. Nowhere else.
- No shaders, no stickers, no tilt, no handwritten voice anywhere in this app.
- Line drawings from `art.ts` render through `react-native-svg`. Strokes are `currentColor` at 1.6. Paths with class `f` take their `--k` colour as fill. Use them in empty states, in `ink-muted`.

### Motion

| Surface | Expression |
|---|---|
| Admin dashboard and EOD summary | High: count-up on the KPI hero (1.6s), sparkline draw-in |
| Admin work screens | Medium: state colour changes only, no decorative motion |
| Waiter view | Low: status colour, list items collapse out when done |
| Kitchen view | Minimal: age colour only. Bumped tickets lift and fade. Nothing else moves |

- Every press scales to .97 over 140ms. No press is silent.
- Gestures track the finger 1:1 and hand off to a spring on release. Exits are faster than entrances and use the ease-in curve.
- Sheets open on a spring from below. Release past 120pt or faster than 0.6pt/ms dismisses. Upward drag resists at 15%.
- Haptics (`expo-haptics`) fire at commit points only: slide threshold crossed, ticket bumped, dish delivered, payment recorded, approval decided, code accepted.
- Reduced motion (`useReducedMotion` from Reanimated): every transition becomes an instant state change, loops stop.
- Timers tick with tabular figures. Seated and ticket timers update every second on the kitchen view, every 30 seconds elsewhere (match `useTick`).

### Components to build in `apps/mobile/components/`

Port each from `ui.tsx` and `mise.css`, with the same props where they make sense: `Button` (primary, secondary, ghost, danger, ink; sizes; loading keeps width and spins a ring; disabled explains why nearby), `Status` (dot, word, icon, `live` dot breathes), `Card`, `Stat`, `Delta`, `Empty` (drawing, situation, what will appear and how, at most one action), `Field` with `Input`, `MoneyInput` (currency symbol prefix, decimal keypad), `Switch`, `Segmented` (sliding thumb), `Tabs`, `Chip` (filter chip fills ink when selected), `Pill`, `Tag` (the action tags from the audit log), `Avatar` (initials), `Diet`, `Spice`, `Skeleton` (shows after 300ms only), `Toast` host, `Sheet` (bottom sheet with grab bar), `ConfirmSheet` (replaces `ConfirmDialog`: title is the question with the object, body says what happens next, required reason when asked, footer note "This action is written to the audit log.", ghost "Keep it" and the destructive verb), `SlideAction` (drag to confirm), `TableTile`, `Ticket`, `Art`, `Banner`, and the charts.

- Dialogs on the web become bottom sheets on the phone. Confirmations with a reason use `ConfirmSheet`.
- `SlideAction` is for commitments that cost something: closing a shift, closing the day, recording a full payment, voiding after cooking. Never for frequent or reversible actions.
- Toasts: ink plate, icon disc, past tense ("Table 7 opened."), optional Undo, three at most, 3.8s, spring in from below.
- Charts with `react-native-svg`, following `DESIGN.md` Charts and `charts.tsx`: rounded rupee ticks (k, L, Cr via `compactMoney`), dashed gridlines, a press-and-drag crosshair with a tooltip and date pill, previous period dashed grey, current solid ink with a rose dot, comparison bars with a darker shadow bar, highlighted bar rose, dotted bars for ranked lists, segmented bars with percentages for shares, heatmap with the busiest cell rose.

### States

Every screen has loading, empty and error states. Errors say what happened, what to do and what the system already did. Never "Something went wrong" and never "invalid".

### Copy

- Reuse the web's strings word for word wherever a screen exists on both. Read them from the admin pages.
- Buttons are a verb and its object: "Record payment", "Bump ticket", "Mark delivered". Never "Submit" or "OK".
- Status words are short and human: "Bill asked", not `bill_requested`.
- No emoji.

### Accessibility

- Every pressable has `accessibilityRole` and an `accessibilityLabel` that names the action and its object.
- Text scales with the system font size. Allow up to 1.3x on staff views and cap the kitchen ticket lines so they do not overflow.
- Contrast follows the tokens. Do not invent colours.

## Step 4: sign-in and the role switcher

- Sign-in mirrors `apps/admin/app/sign-in/page.tsx`: brand panel with the pattern, "Sign in", "We email a six-digit code. No password to remember.", a "Work email" field, "Email me a code", then six code cells that auto-advance, accept a pasted code and verify on the sixth digit. Same error copy. Same demo fallback: if the OTP route is unreachable, code `563051` works.
- After the code checks out, `canSignIn` from core decides access, exactly as on the web. Unlike the web, every role may sign in here.
- Keep the session in MMKV through core's `signIn`. Signing out returns to sign-in.
- A person with one role lands on that view. A person with several sees a role switcher on first launch and in the account sheet: Kitchen, Waiter, Admin (`master_admin` and `admin` both open the admin view). Remember the last view.
- Kitchen admins and waiters never see prices, bills, sales, guests, stock values or accounts. Enforce it by what each view renders, not by hiding with styles.

## Step 5: the views

### Kitchen view (plan.md Phase 3)

Minimal expression. High-contrast text and age colour only. Works on a phone in portrait and on a tablet in landscape.

- Station picker at the top, from `stations`. Remember the choice.
- Ticket grid: one column on phones, two or three on tablets by width. A ticket is a tab's lines for the chosen station that are `sent` or `preparing`, oldest first, then the manual order.
- Ticket head: table label or order number and channel, live age as `mm:ss`, on `age-fresh`, `age-warn` past `warnMin`, `age-late` past `lateMin` with the outline turning red. An age bar under the head fills toward `lateMin`.
- Ticket meta: channel, guests or course.
- Lines in the kitchen style: `2 × Thukpa`, modifiers and note on a second line in body size. Tap a line to bump it, with a strike-through and a haptic.
- "Start ticket" while lines are `sent`, then a full-width 72pt "Bump ticket" once preparing. Bumped tickets lift and fade out.
- Held courses show a "Fire course N" button.
- Changed or voided lines: `danger-soft` ground, a red edge, a "Changed" or "Cancelled" label and what it was. A cancel overlay with striped danger bands, the item, the table and who voided it, and a 56pt "Got it". Stays until acknowledged.
- Move a ticket up or down by long-press and drag, or by up and down buttons. Pick the one you can build cleanly with Gesture Handler.
- All-day rail: a bottom sheet on phones, a side rail on tablets. Item totals across open tickets for the station in 30pt figures. Each row toggles availability. Unavailable items read "86'd" in danger with the name struck through.
- Waste log: stock item, quantity, reason, through `logWaste`. Stock values are never shown.
- Empty: "No tickets for Hot line." and one line on what appears and when.
- Keep the screen awake while the kitchen view is open (`expo-keep-awake`, add it).

### Waiter view (plan.md Phase 3)

Low expression. 56pt targets. Bottom tabs: Deliver, Requests, Tables.

- Deliver: every `ready` line across tabs, grouped by table, oldest first. Each row: table number in the display voice coloured by state, dish and quantity, how long it has been ready. A "Mark delivered" button per dish and "Deliver all for Table 7" per group. Delivered rows collapse out.
- Requests: tables with an open request (water, waiter, bill), oldest first, tinted icon tile by type, table, how long ago, and one action: "Acknowledge", then "Close". Uses `ackRequest`.
- Tables: every table with its state word, guests, minutes seated and the next relevant fact (held course, request waiting). Tap a free table, pick the guest count with a stepper, "Open table". Then show the session code large in tabular figures with "Give this code to the guests." Tap a seated table to see its code again. Mark cleaning tables as reset. Close a seated table that never ordered.
- Badge counts on the tabs. No prices anywhere.

### Admin view (plan.md Phase 5, admin parity)

Every page in `apps/admin/app/(admin)/` gets a phone screen with the same features, the same data and the same copy. Medium expression on work screens, high on the dashboard. The owner-only pages (People, Settings) show the same "Only the owner can open ..." state as `OwnerOnly` for admins.

Navigation: bottom tabs Today (dashboard), Floor, Orders, Bills, More. "More" lists the rest in the web sidebar's groups and order from `shell.tsx` (Overview, Service, Money, Kitchen & stock, Insights, Admin), with the same labels, icons and count badges. A bell in the header opens the notification centre with the web's notices and "Mark all read". A "+" in the header offers the web's quick actions: New counter order, Add a bill to pay, Add a menu item, New purchase order.

Per screen, the phone layout:

- **Dashboard**: greeting headline, KPI hero (today's sales, display voice, count-up) with comparison chips spelled out ("vs last Tue"), sparkline to the card edges, small stats (covers, average bill, open tables), payment mix as a segmented bar, the alert feed with action tags, and the end-of-day summary card in Daylight once the day is closed.
- **Approvals**: pending first. Each request says who, what, the amount and the reason. Approve and Reject with a reason. Owner only can decide; admins see their own requests and outcomes.
- **Floor**: area segmented control, then a grid of `TableTile`s (two columns, three on wide phones) with state colour, number, status chip, timer and request badge. Tap opens a table detail sheet with the state-dependent primary action and Move, Merge, Split, Hold, New code. Skip the floor plan editor's free drag on phones; offer add, rename, seats, shape and area edits as a form.
- **Orders**: live board grouped by channel and state, kitchen progress per order, and new order entry: pick channel, table or name, add items from a searchable menu with modifier sheet (radio rows for single choice, checks for extras), notes, course, quantity stepper, then "Send to kitchen · रू 1,140" with the live total in the button.
- **Bills**: list of open and recent bills. Bill detail: lines with origin chips (staff first name, or guest phone in `pop-lilac`), void with reason, discount within the limit or a request above it, totals from `tabTotals`/`computeBill` with the total as the one display element, split (one bill, equally, by item, by seat, by amount), record payments by cash, card, QR or credit account or a mix, and print through `expo-print` with the same receipt layout the web prints. Refunds go through a credit note request.
- **Bookings**: today and upcoming, waitlist with quoted minutes, the same status words and colours as the web, add booking and add to waitlist.
- **Cash shift**: open with a float, blind close (never show expected before the count), the difference after.
- **Clearance**: per method recorded total, actual entry, clear or flag with a note, deposits, "Close the day" as a slide action.
- **To pay** and **To collect**: due and overdue lists with `dueText`, record payments and collections in full or in part, reminders.
- **Menu**: categories, items with diet, spice, price, station, availability switch, item edit form, modifier groups, station time limits. Photo upload is out until the API exists; keep the drawing picker the web uses.
- **Stock**: levels, running low, counts with a phone counting layout (one item per row, big steppers), waste log.
- **Purchasing**: to-buy list, purchase orders, receive against an order.
- **Reports**: the web's charts and tables, stacked. CSV export writes a file and opens the share sheet.
- **Guests**: list, profile, feedback with resolve, bonus points for the owner.
- **People** (owner): invite, roles, revoke and restore, resend, transfer ownership.
- **Audit log**: filter by person, action and date. Admins see their own actions only.
- **Settings** (owner): every field the web has.

Lists replace tables on phones: a row shows the two or three facts that matter, and tapping opens the full record in a sheet or a pushed screen.

### Push notifications

Set up `expo-notifications` and ask for permission after sign-in. Real pushes need the API, which does not exist. For now, fire a local notification when the app is in the background and the local store gains: a new ticket or cancel (kitchen), a ready dish or request (waiter), an approval, cash difference or low stock (admin). Approvals get Approve and Reject actions on the notification for the owner. Keep this code in one file so the API can replace the trigger later.

## Done means

- `packages/core` and `packages/tokens` exist, the admin app imports from them, and nothing in `apps/admin/lib` duplicates core.
- `apps/mobile` has sign-in, the role switcher, the kitchen view, the waiter view and every admin screen listed above.
- No raw colour, radius, font size or duration in any mobile component. Everything comes from `@resto/tokens`.
- `plan.md` Phase 3 and Phase 5 boxes you finished are ticked, and a short `apps/mobile/README.md` says how to run it (`pnpm -F @resto/mobile start`) and what is local-only until the API ships.
- The branch is pushed and a PR to `main` is open. The PR description lists what was built, what was skipped and why, and says plainly that nothing was run.
