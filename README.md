# Shoping

Shop from Taobao, Pinduoduo, 1688 and Alibaba from Mongolia, without an account on any of them. Customers describe what they want in Mongolian, English or Chinese, compare options, choose a cargo company and pay in MNT. Purchasing agents, or an authorised provider's API, do the buying.

**Built with** Next.js 16, TypeScript, Tailwind CSS, Supabase and the Claude API.

## What works without any marketplace contract

A customer pastes a product link, an agent opens it and records the real price, and the customer orders and pays by bank transfer. The agent buys it, uploads proof, and the order is tracked to Ulaanbaatar.

Live search, review analysis, QPay and automatic purchasing each need credentials or a contract. Until then the app says the service is not connected; it never shows sample data. See [docs/INTEGRATIONS.md](docs/INTEGRATIONS.md).

## Run it locally

Needs Node.js 22 and Docker.

```bash
npm install
npm run db:start            # prints the local URL and keys
cp .env.example .env.local  # fill in the "Required" section from the output
npm run dev
```

Open http://localhost:3000. Confirmation emails arrive at http://127.0.0.1:54324.

### First administrator

Register in the app, then run this once in the SQL editor (or `psql` locally):

```sql
insert into user_roles (user_id, role)
select id, 'admin' from auth.users where email = 'you@example.com';
```

Then open `/admin`. The overview lists what is missing before you can take orders: exchange rate, service fee, cargo company, payment method. Give other people roles in Admin → Users.

## Tests

| Command | Checks | Needs |
| --- | --- | --- |
| `npm test` | Links, prices, AI output checks, adapters, QPay, translations | nothing |
| `npm run test:db` | Order rules, payments, row level security | `npm run db:start` |
| `npm run build && npm run test:e2e` | 21 journeys in a real browser, phone and desktop | local database, Playwright with Chromium |
| `npm run typecheck`, `npm run lint` | | nothing |

The browser tests **clear the local database**. They only connect to `127.0.0.1`, and use stand-ins for Claude, QPay and the marketplace gateway.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Integrations and marketplace adapters](docs/INTEGRATIONS.md)
- [Database](docs/DATABASE.md)
- [HTTP API and server actions](docs/API.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Implementation plan and status](docs/PLAN.md)
