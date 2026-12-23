# Database

Migrations in `supabase/migrations` are the source of truth.

| Area | Tables |
| --- | --- |
| People | `profiles`, `user_addresses`, `user_roles` (admin, support), `purchasing_agents` |
| Catalogue | `marketplaces`, `product_categories`, `marketplace_products`, `product_variants`, `product_sellers`, `product_reviews`, `product_review_analyses` |
| Discovery | `ai_recommendations`, `saved_products`, `product_views`, `sourcing_requests` |
| Pricing | `exchange_rates` (append-only), `platform_fees`, `admin_settings` |
| Cargo | `cargo_companies`, `cargo_rates`, `shipments` |
| Orders | `shopping_carts`, `cart_items`, `orders`, `order_items`, `order_delivery_details`, `order_status_history`, `order_transitions` |
| Money | `payments`, `payment_events`, `refunds` |
| Purchasing | `purchase_attempts`, `purchase_confirmations` |
| Service | `support_tickets`, `support_messages`, `notifications`, `audit_logs`, `rate_limits` |

## Access

- RLS is on for every table. Grants are revoked first, then given back per table.
- Orders, payments, refunds and purchases have **no** insert or update grant for signed-in users. They change only through the functions below.
- Purchase confirmations (what we actually paid) are visible to administrators and the agent who bought.

## Functions

| Caller | Functions |
| --- | --- |
| Anyone | `search_catalogue`, `trending_products` |
| Customer | `quote_cart`, `place_order`, `create_payment`, `cancel_order`, `open_ticket`, `reply_ticket`, `recommended_products`, `my_roles` |
| Agent | `claim_order`, `record_purchase`, `transition_order`, `update_shipment`, `agent_save_product`, `agent_decline_request` |
| Admin | `admin_confirm_bank_transfer`, `admin_request_refund`, `admin_complete_refund`, `admin_assign_agent`, `admin_release_attempt`, `admin_list_users`, `admin_overview` |
| Server only | `ingest_product`, `confirm_provider_payment`, `begin_purchase_attempt`, `finish_purchase_attempt`, `consume_rate_limit` |

Each function checks the caller's role itself and raises a short code such as `quote_changed`. The app translates codes with the `error.*` strings.
