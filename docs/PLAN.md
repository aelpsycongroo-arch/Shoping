# Implementation plan and status

"Tested" means automated tests cover it against a local database and, for outside services, stand-ins.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 Foundation | Schema, row level security, sign-in, three languages, design system | Done, tested. Google sign-in needs an OAuth client |
| 2 Aggregation | Adapters, common product format, search, photo search, link import | Done, tested with stand-ins. **No live marketplace connected** |
| 3 AI | Requests in plain language, review analysis, comparison, recommendations, translation | Done, tested with a stand-in. **Not yet run against the live model** |
| 4 Purchasing | Cart, checkout, cargo, orders, agent desk, API purchasing | Done, tested |
| 5 Operations | Bank transfer, QPay, refunds, tracking, admin, notifications, support | Done, tested. **QPay not yet run against its sandbox** |
| 6 Production | Security checks, tests, deployment guide | Code done. Deployment, load testing and an outside security review remain |

## Not built

- Email and SMS notifications: messages appear in the app only
- Automatic exchange rates: an administrator enters the rate
- Payment providers other than QPay and bank transfer
- Live parcel tracking from cargo companies: staff enter tracking numbers and update statuses
