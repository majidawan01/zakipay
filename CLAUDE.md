# ZakiPay: standing rules

Read `PLAN.md` fully at the start of every session. It is the source of truth for scope and milestones.

## Working rules
- Do one milestone at a time, then stop and report. Do not start the next one unasked.
- Do not make git commits, branches or pushes. The developer does all git work.
- Use invented test data only (fake names, phones, tazkira numbers).
- Clean up any test users or test data you create.
- Tests use the `zakipay_test` database. Never touch the real `zakipay` database: do not delete real data or reset any real user's password. When running server tests, set `MONGODB_URI` to the `zakipay_test` URI explicitly, because `tests/setup.js` uses `MONGODB_URI` if it is set and drops that database at the end.

## Data rules
- Money is integer minor units (1500.50 -> 150050). Never floats. Never add different currencies together.
- The server decides `ownerId`, `receiptNo` and `status`; ignore them if the browser sends them.
- Receipts are never edited or deleted. A mistake is voided and reissued.
- Every receipt query is scoped to the logged-in user (`ownerId` from the session; admins may choose a user or see all). Never use `findById` alone on receipts for operators.

## UI
- Keep the UI in Pashto, right-to-left (`dir="rtl" lang="ps"`); phone, tazkira and amount inputs are `dir="ltr"`.

## Dev setup
- `server/.env` needs `ALLOWED_ORIGINS=http://localhost:5173` for the Vite dev server.
- MongoDB runs locally as the single-node replica set `rs0` (transactions need it).
