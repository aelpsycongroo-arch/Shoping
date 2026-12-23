# API

Pages read through Supabase with the visitor's own session, so row level security applies. Changes go through server actions in `src/app/actions`, which validate input with Zod and call a database function. There is no public API.

## HTTP routes

| Route | Caller | Request | Response |
| --- | --- | --- | --- |
| `POST /api/assistant` | Signed-in customer | `{query, marketplaces?}` | Newline-delimited JSON: `{stage}` lines, then `{id}` or `{error}`. Open `/assistant/{id}` for the result |
| `POST /api/image-search` | Signed-in customer | `{image: base64 JPEG, marketplaces?}` | `{query, ids}` or `{error}` |
| `GET/POST /api/webhooks/qpay` | QPay | `?payment={id}&sig={hmac}` | `SUCCESS`, 403 for a bad signature, 500 to be called again |
| `GET /api/cron/payments` | Vercel Cron | `Authorization: Bearer {CRON_SECRET}` | `{checked, tally}` |
| `GET /auth/callback` | Supabase Auth | `?code=` or an email token | Redirect inside this site |

Errors are short codes, translated by the `error.*` strings. Status codes: 400 invalid, 401 not signed in, 429 over the limit.

## Limits per person

The assistant's daily limit is set in Admin → Settings. Photo search allows 30 a day. Sign-in, sign-up, reset, search and support limits are next to their calls to `rateLimit()`.

## Server actions

| File | Actions |
| --- | --- |
| `shop.ts` | cart, saved products, price requests, review translation |
| `auth.ts` | register, sign in, Google, reset, sign out |
| `orders.ts` | place order, start and check payment, cancel |
| `account.ts` | profile, addresses, support, notifications |
| `staff.ts` | everything agents and administrators do; each action checks the role, and the database checks it again |

Database functions are listed in [DATABASE.md](DATABASE.md).
