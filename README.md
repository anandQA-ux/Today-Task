# MyDay Planner

An activity tracker and a finance tracker that run entirely in your browser. You choose one when the app opens.

## Use it
Double-click **`MyDay Planner.html`** (Edge or Chrome). No server, install, login or internet is needed.

- Data is saved in this browser's localStorage. Another browser or computer will not see it.
- Clearing browsing data deletes it. Use **Settings > Export JSON** for backups.
- Reminders fire only while the app is open. A task with no time is reminded relative to 9:00 AM.
- Default timezone is Asia/Kolkata; change it in Settings.

## Notifications
- **Desktop:** open the app, click **Turn on** on the Dashboard, and choose Allow.
- **Phone:** a phone needs the app on an https address. Upload the contents of `dist/` (5 files) to any static host, open the address on the phone, use **Add to Home screen**, then click **Turn on**.
- Reminders fire only while the app is open. Phones may pause an app left in the background.
- Each device keeps its own data. Move it with Export / Import JSON.

## Features
- Dashboard with today's focus, quick add, streak and 7-day chart
- Tasks: priority, category, due date/time, repeat, checklist, progress, list and drag-and-drop board
- Calendar: month, week, day and agenda views, drag to reschedule
- Appointments with overlap warnings
- Progress charts with table views
- Accounts: bank, cash in hand, credit cards and pay later, with balances, limits, transfers and repayments
- Lend and borrow: money given or taken per person, part repayments, pending amounts and reminders
- Donations: recipient, receipt number, 80G receipts and financial-year totals
- Paste SMS: fills in an entry from a bank or card message, read on the device
- Subscriptions and auto-pay: monthly and yearly cost, confirm debits, stop or resume
- Finance: income, expenses, bills to pay (with reminders), and reports by period with CSV export and print
- Built-in and custom categories for tasks, income and expenses
- Light/dark theme, desktop and in-app reminders, JSON export/import (merge or replace)

## Change the code
Needs Node.js 20.19+ or 22.12+.

    npm install
    npm test
    npm run build     # type-checks and regenerates "MyDay Planner.html"

| Folder | Contents |
|---|---|
| `src/data` | where data is loaded and saved (see below) |
| `src/lib` | dates, tasks, analytics, storage, reminders (pure functions, tested) |
| `src/context` | app data and toast providers |
| `src/hooks` | theme, routing, clock, reminders |
| `src/components` | reusable UI and forms |
| `src/pages` | one file per screen |

## Sign-in
Accounts live in the browser that created them; they do not work across devices. The first account takes over
any records made before sign-in existed. Passwords are kept only as salted hashes, and the records themselves
are not encrypted. A server login can replace it by writing another `AuthService` (`src/auth/auth.ts`)
and selecting it in `src/auth/index.ts`.

## Moving to a database later
Screens do not touch storage. To use MySQL, write an API (the app must never connect to the database itself),
then a `DataStore` (`src/data/store.ts`) that calls it, and select it in `src/data/index.ts`.

- `load()` returns the signed-in person's data.
- `save(next, changes)` receives the rows to insert, update or delete; apply them in one transaction.
- `subscribe()` can poll or do nothing.

Still to be designed: server login, the API, the tables, offline sync, and moving existing data (use a JSON export).
