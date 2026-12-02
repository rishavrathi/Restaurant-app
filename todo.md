# To-do

This list covers everything still missing before Puzzles works as one shared system. It starts with the corners that were cut and why, then gives the target design, then the work in order.

## What was cut, and why

| Cut | What it means today | Why it happened |
|---|---|---|
| No shared backend | Every app keeps the whole restaurant in its own storage. The phone uses MMKV, the website uses `localStorage` (`packages/core/src/store.ts:12`). An order on a phone never reaches the owner, the waiter or the kitchen. | Each phase was built against an in-memory store so screens could ship fast. The Neon database, API and Realtime layer in `plan.md` were never built, and `packages/db` is imported by nothing. This should have been said up front. |
| Data wipes every day | `load()` reseeds when `seededOn` is not today (`store.ts:31`). Orders, bills and tables vanish overnight. Only users, campaigns and future bookings carry over. | A demo convenience that keeps the seed data fresh. |
| Staff alerts are local | `apps/mobile/src/lib/notify.ts` compares snapshots of the local store. The cook gets a "new ticket" alert only if the order was placed on the cook's own device. | Same root cause as the missing backend. |
| No payments from guests | Guests cannot pay anything in the app or on the website. Only staff record payments with `recordPayment`. Bookings take no deposit and pickups are pay-at-counter. | `plan.md` deferred payments to Phase 10. Nothing stood in for them, not even a simulation. |
| "On hold" pickups never release | A pickup more than 30 minutes away is created with every line `held` (`diner.ts:317`). Nothing moves it to the kitchen when the time comes. The app shows "On hold" forever. | The release step was never written. |
| Bookings ignore capacity | `bookTable` checks only special-event seats (`diner.ts:360`). Ten parties of eight can book the same 7:30 slot. No table is assigned or held. | Availability was skipped to get the form done. |
| "See your booking" goes nowhere | On the Visit tab it remounts the form (`visit.tsx:39`). From the booking screen it returns to the top of Visit. There is no booking detail screen. | The confirmation screen was built before anywhere existed to land. |
| Waitlist is cosmetic | The wait quote is `10 + 8 × parties ahead` (`diner.ts:397`). Marking a party "Seated" opens no table and starts no bill. | Built as a list, not as part of the floor. |
| Food sheet is slow to open | See the sheet section below. | Every sheet is a full native `Modal`, and the item sheet does a lot of work on its first frame. |

## Target design

### Data and real time

- One Neon Postgres database is the only source of truth. Every app reads and writes through one API (Hono on Vercel functions), as `plan.md` already says.
- Each action in `packages/core` (`tableOrder`, `pickupOrder`, `bookTable`, `recordPayment`, `fireCourse` and the rest) becomes an API command. The command checks the person's role, runs in one transaction and writes an audit event.
- Apps apply changes optimistically, then confirm with `awaitTxId()`.
- Neon Realtime live queries push every committed change. Each role subscribes only to what it may see:
  - **Guest:** their own orders, bills, bookings and waitlist place, plus their table's open tab.
  - **Waiter:** the floor, their tables' tabs, requests and ready dishes.
  - **Kitchen:** tickets for their station.
  - **Owner and managers:** everything.
- Staff push notifications come from the server when a command commits, not from diffing a local store.
- The daily reseed goes. The database is seeded once, and demo data can be reset with one admin button.

### Booking, end to end

States: `requested → confirmed → arrived → seated → completed`, with `cancelled` and `no_show` as exits.

1. **Pick.** Day, time, party size, seating, occasion, note. The time wheel shows only slots with room left. Each booking blocks a table for a set length (90 minutes to start, set in Settings). Guests book a party size against table capacity. They never pick individual seats, so two people cannot fight over a seat.
2. **Hold and pay.** Sliding to book puts a hold on the slot for 10 minutes and opens the payment step, if a deposit is on. The hold stops two guests from taking the last table at once. The API takes it inside a transaction with a constraint on table and time window.
3. **Confirm.** The booking is `confirmed` right away when payment succeeds, or when no deposit applies and auto-confirm is on. Otherwise it waits as `requested` for staff. The guest gets the confirmation screen.
4. **See your booking.** The button opens a new booking detail screen, `/user/booking/[id]`. It shows:
   - status as a timeline
   - date, time, party and seating
   - the table, once assigned
   - the deposit receipt
   - the pre-order
   - buttons to change, cancel, get directions and add to calendar
   - the cancellation policy and the refund the guest would get
5. **Where bookings live.**
   - **Guest app:** Visit tab "Your bookings" list, the home screen "Coming up" row, and the detail screen.
   - **Guest website:** `/me`.
   - **Staff:** the Bookings screen, with today, upcoming and waitlist.
   - **Floor:** the assigned table shows as reserved from 15 minutes before.
6. **Before the visit.** A reminder email goes out, and the pre-order fires to the kitchen a set time before arrival.
7. **Arrival.** The host marks the party arrived, then seated. Seating opens the table's bill with the deposit already applied as a payment. The guest's phone joins the table without a code, because the booking proves who they are.
8. **No-show and cancel.** A late cancel or a no-show keeps the deposit, per the policy in Settings. An early cancel refunds it through the simulated gateway.

### Walking in

1. **Free table.** The host opens it on the floor. The app gives a 4-digit code. The guest scans the table QR, enters the code and orders.
2. **No free table.** The guest joins the waitlist from the app, or the host adds them. The quote comes from how long current tables have been seated and the open bookings, not a fixed formula.
3. **Table ready.** The host taps "Table ready" on a specific table. The guest gets a push and an email and has 10 minutes to arrive. Tapping "Seated" opens that table's bill and links the guest's phone.
4. **Protecting bookings.** A walk-in cannot take a table that is reserved for a booking inside the next booking length.

### Payments, simulated end to end

There is no real gateway, merchant account or webhook. A **Demo Pay** module inside the API behaves like one, so the flow and the records match what a real integration would produce later.

- **Payment intent.** The API creates an intent with an amount, a purpose and an idempotency key. Purpose is one of booking deposit, pickup order, table bill or tip. Intent states are `created → pending → succeeded | failed | expired`, plus `refunded`.
- **Methods the guest sees:**
  - UPI or QR: a demo QR with a `upi://pay?pa=demo@puzzles&am=…` payload and a countdown. A "Simulate payment" control stands in for the bank app.
  - Card: a form that accepts documented test numbers. One succeeds, one is declined, one needs a fake OTP step.
  - Pay at the restaurant: for pickups and bills only.
- **Webhook stand-in.** The API settles a pending intent after a short delay, as a webhook would. The app watches the intent through its live query, so the result appears on every device at once.
- **Where payments happen:**
  - booking deposit
  - pickup prepay
  - paying the dine-in bill from the phone, with split by amount or by item, plus tip
  - refunds on cancel
- **Staff side.** Every guest payment lands on the bill as a `Payment` with method and reference. It shows in cash clearance, day close and reports. Staff can refund it with a reason, and the refund writes an audit event.
- **Receipts.** Each paid intent gets a receipt in the guest's bills, which can be saved or shared.

## Work, in order

### 1. Quick fixes in the current code
- [x] "See your booking" opens a real booking detail screen.
- [x] Release held pickup lines to the kitchen 30 minutes before pickup. Label them "Scheduled for 7:30" until then, not "On hold".
- [x] Make the food sheet open instantly:
  - [ ] Render sheets in one host mounted at the app root instead of a new native `Modal` per open. Not done: the sheet still uses a `Modal`, but its spring now starts after the first layout.
  - [x] Start the spring from off screen after layout, not a fixed 800.
  - [x] Replace the chain of `setState` calls during render in `ItemSheet` with one reset keyed on the item.
  - [ ] Defer the option rails and note field until after the first frame. Not done: one keyed render was enough.
- [x] Use the app logo on the admin and guest websites, including favicons.
- [x] Remove the "Busy hours" card from the website reports.
- [x] Remove the Gift tile from the app home screen.
- [x] Make cards in the same row on the admin website the same height. Bills and Floor keep their sticky side panel.

### 2. Backend and real time (the core of the problem)
- [x] Store the outlet in Neon: a snapshot row, an event log of diffs and an idempotent mutations table, created and seeded on first request. Changed from the Drizzle plan.
- [x] Build the API (`server/*.ts`, bundled to `api/*.mjs`): email-code session, role and ownership checks, one command per store action, audit events. Changed from Hono.
- [x] Real time through long polling with a per-role view. Neon Realtime is not enabled on this project.
- [x] Swap `act()` in `packages/core` for a client that calls the API and applies optimistic updates. Reads come from live queries. Keep the same hooks so screens barely change.
- [x] Wire the phone app, guest website and admin website to it.
- [ ] Send staff push notifications from the server. Not done: needs FCM. Phones raise local notifications from synced changes while the app runs: new ticket, dish ready, table request, booking, payment.
- [x] Remove the daily reseed. "Reset demo data" in Settings keeps accounts and guests' future bookings.

### 3. Bookings
- [x] Add availability: tables, seats, booking length and existing bookings. Hide slots that are full.
- [x] Add the 10-minute slot hold. Double booking is blocked by running every command in order against one version, not by a database constraint.
- [x] Add booking deposit settings: on or off, amount per guest, and the cancellation window.
- [x] Build the booking detail screen in the app, with change and cancel. The website lists bookings with pay and cancel.
- [x] Add table assignment on the staff side, the reserved state on the floor, and the arrival-to-seated flow that opens the bill.
- [x] Send pre-orders to the kitchen when the party is seated. Keep the reminder email.
- [x] Mark no-shows automatically after a grace period, with the policy applied to the deposit.

### 4. Walk-ins and waitlist
- [x] Base quotes on real table turn times and upcoming bookings.
- [x] "Table ready" picks a table and notifies the guest by email and in the app.
- [x] "Seated" opens the bill and links the guest's phone.
- [x] Stop walk-ins from taking reserved tables. Staff can still seat anyway.

### 5. Demo Pay
- [x] Add payment intents, idempotency keys and the state machine in the API.
- [x] Build the guest payment sheet: demo UPI QR, test cards with a fake OTP, and pay at the restaurant.
- [x] Settle intents after a delay, as a webhook would, with success, decline and timeout cases.
- [x] Wire it into the booking deposit, pickup prepay, and dine-in bill pay with tip. Split is not in the interface yet.
- [x] Add refunds on cancel, by guest or staff, inside the free window.
- [x] Guest payments land on the bill as card or QR, so clearance and reports count them.
- [x] Show a payment reference on success. The bill receipt lists each payment.

### 6. Check the whole flow on more than one device
- [ ] A guest orders on a phone. The kitchen, waiter and owner see it within a second.
- [x] A guest books and pays a deposit. Staff see it, assign a table, seat the party, and the deposit appears on the bill.
- [ ] A walk-in joins the waitlist, gets "Table ready", is seated and pays from the phone.
