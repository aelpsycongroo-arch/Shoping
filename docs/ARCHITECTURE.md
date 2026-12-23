# Architecture

A secondary shopping platform: customers in Mongolia find products from Taobao, Pinduoduo, 1688 and Alibaba, pay us in MNT, and we buy and ship on their behalf. They never need an account on a Chinese marketplace.

```
Browser ── Next.js on Vercel ──┬── Supabase (Postgres + RLS, Auth, Storage)
                               ├── Marketplace adapters ── official API or authorised gateway
                               ├── LLM provider (Claude by default)
                               ├── QPay (invoice + server-side payment check)
                               └── Purchasing gateway (optional) / purchasing agents
```

## Where rules live

| Rule | Enforced in |
| --- | --- |
| Who can see or change a row | Postgres RLS and grants (`20261223145741_security.sql`) |
| Prices, fees, totals | `app.compute_quote()`. Checkout and order creation call the same function |
| One order per confirmation | per-user lock + unique idempotency key in `place_order()` |
| "Paid" needs a verified payment | trigger `guard_status`; applies to the service role too |
| "Purchased" needs a confirmation for every item | the same trigger + unique `purchase_confirmations.order_item_id` |
| At most one live automated purchase per item | partial unique index on `purchase_attempts` |
| Status history, notifications, audit log | triggers, so no code path can skip them |

The web app validates input and presents results. It is not trusted with money or status changes.

## Code map

```
src/app/(shop)      customer pages            src/lib/marketplace  adapters, URL parsing, ingestion
src/app/(staff)     agent desk, admin         src/lib/ai           LLM provider, shopping pipeline, review analysis
src/app/actions     server actions            src/lib/payments     QPay, bank transfer
src/app/api         streaming, webhooks, cron src/lib/purchasing   automated purchase gateway
src/proxy.ts        session refresh, CSP      src/lib/i18n         mn / en / zh strings
supabase/migrations schema, functions, RLS    tests/               unit, database, end-to-end
```

## Order lifecycle

```
draft → awaiting_payment → payment_received → awaiting_purchasing → purchasing → purchased
      → seller_preparing → shipped_to_china_warehouse → arrived_china_warehouse
      → in_international_transit → arrived_mongolia → ready_for_pickup → delivered
cancelled / refunded branch off
```

- `draft` is only the instant inside `place_order()` before the customer's confirmation is recorded. The cart is the editable draft.
- Payment verification moves an order through `payment_received` to `awaiting_purchasing`, where agents can claim it.
- Allowed manual moves are rows in `order_transitions`.
- Cancelling a paid order queues a refund. Money that arrives for a cancelled or already-paid order also queues one.
- A refund is complete only when an administrator enters the bank or provider reference.

## Product truthfulness

Every product carries its own evidence:

- `purchase_status`: `ready` (price confirmed by an agent, or by a provider the admin marked as trusted, within `price_max_age_hours`), `needs_price_verification`, or `unavailable`. Only `ready` can be ordered.
- `reviews_status`: `retrieved`, `none`, or `unavailable`. The UI says when reviews could not be read.
- Rating, purchase count and seller rating are nullable, and shown as "not provided" when null.

## AI pipeline

A fixed workflow, not an open-ended agent:

1. **Understand** the request: requirements, budget, components, Chinese queries. May ask one clarifying question.
2. **Search** connected marketplaces and our catalogue.
3. **Read** details and reviews of the top candidates.
4. **Analyse reviews**, cached per product. The model must cite review numbers. Code discards citations that do not exist and counts the rest, so "4 of 30 mention this" is arithmetic, not a model claim.
5. **Recommend** by reference to candidates only. Unknown references are discarded. Prices, ratings and totals shown are read from the database, never from model output.

Listings and reviews are untrusted text: they are passed as data, and the model has no tools, so injected instructions cannot trigger actions.

## Decisions worth knowing

- **Cargo is paid on arrival by default** (`cargo_prepaid = false`): actual weight is only known at the warehouse. If a weight is unknown the cargo cost is shown as unknown, not guessed.
- **Purchasing agents cannot see customer names, phones or addresses.** They are in a separate table.
- **The MNT rate is entered by an administrator** and kept as history; each order stores the rate it used.
- **Notifications are in-app.** Email or SMS needs a provider to be chosen.
