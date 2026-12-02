# Puzzles mobile

The Expo app with three views on one install: kitchen, waiter and admin. It shares its data layer with the web dashboard through `packages/core` and its design values through `packages/tokens`.

## Run it

```
pnpm install
pnpm -F @resto/mobile start
```

The app uses native modules (MMKV, Reanimated, Gesture Handler), so it needs a development build rather than Expo Go:

```
pnpm -F @resto/mobile ios
pnpm -F @resto/mobile android
```

Copy `apps/mobile/.env.example` to `apps/mobile/.env` and set `EXPO_PUBLIC_API_URL` to the deployed admin site so sign-in codes go out by email. Without it, the app falls back to the demo code `563051`, the same as the web.

## Who sees what

| Role | View |
|---|---|
| Kitchen admin | Kitchen: tickets by station, bump, fire, all-day counts, availability, waste |
| Waiter | Waiter: dishes to deliver, guest requests, tables and session codes |
| Admin, owner | Admin: every page of the web dashboard, rebuilt for phones |

A person with several roles picks a view after sign-in and can switch from the account sheet.

## Local only until the API ships

There is no shared API yet. Each device keeps its own copy of the Puzzles demo data in MMKV, seeded the same way the web seeds `localStorage`. An order placed on one phone does not reach another phone or the web.

When the Hono API from `plan.md` exists, the read and write functions in `packages/core/src/store.ts` change to call it, and both the web and this app pick that up. Push notifications are local for now; `src/lib/notify.ts` is the one file the API replaces.

## Layout

- `src/app/`: routes (Expo Router)
- `src/components/`: the Mise component kit for React Native
- `src/views/`: screen pieces per view
- `src/lib/`: storage, session, notifications, hooks
- `assets/fonts/`: Haffer XH and Season Mix, converted from the web's woff2 files
