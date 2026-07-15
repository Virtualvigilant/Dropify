# Merchant-Driven Dropship Marketplace — Implementation Plan

**Model:** Platform-fulfilled dropshipping with commission-based merchant distribution.
**Stack assumed:** Next.js (App Router) + TypeScript + Supabase + M-Pesa Daraja + WhatsApp.
**Scope:** MVP through to a fully working three-surface platform (Marketplace, Merchant Dashboard, Admin Dashboard). Tokens/wholesale tier intentionally excluded — noted only as a future phase.

---

## 1. System Overview

Three surfaces, one shared product/order backbone:

1. **Public Marketplace** — anyone browses and buys directly, no merchant required.
2. **Merchant Dashboard** — approved merchants curate which products they sell, get trackable links, track sales/commission.
3. **Admin Dashboard** — you manage shops/suppliers, products, pricing, order fulfillment, and payouts.

Core principle: **every sale must be attributable** — either "organic" (no merchant) or "merchant-referred" (commission owed). This attribution layer is the single most important thing to get right technically, because everything else (trust, payouts, disputes) depends on it.

```
Supplier Shops → You (source & mark up) → Products in Marketplace
                                                  │
                        ┌─────────────────────────┼─────────────────────────┐
                        ▼                          ▼                        ▼
                 Organic Customer          Merchant shares link      Admin manages
                 buys directly             → Customer buys           products/orders/payouts
                        │                          │
                        └──────────┬───────────────┘
                                   ▼
                         Order created (Daraja STK)
                                   ▼
                    Admin fulfills → delivers → commission
                    released to merchant (if referred)
```

---

## 2. Database Schema (Supabase / Postgres)

```sql
-- Auth handled by Supabase auth.users; extend with profiles

profiles (
  id uuid primary key references auth.users,
  full_name text,
  phone text unique not null,
  role text check (role in ('customer','merchant','admin')) default 'customer',
  created_at timestamptz default now()
)

merchants (
  id uuid primary key references profiles(id),
  referral_code text unique not null,       -- short code e.g. "EPH234"
  status text check (status in ('pending','approved','suspended')) default 'pending',
  commission_rate numeric default 0.10,     -- allows future tiered rates
  total_sales_count int default 0,
  total_commission_earned numeric default 0,
  total_commission_paid numeric default 0,
  created_at timestamptz default now()
)

shops (                                      -- your suppliers
  id uuid primary key default gen_random_uuid(),
  name text not null,
  contact_phone text,
  location text,
  reliability_score numeric default 5.0,     -- track late/failed sourcing
  notes text,
  created_at timestamptz default now()
)

categories (
  id uuid primary key default gen_random_uuid(),
  name text unique not null,
  slug text unique not null
)

products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops(id),
  category_id uuid references categories(id),
  name text not null,
  slug text unique not null,
  description text,
  images text[],                             -- Supabase Storage URLs
  cost_price numeric not null,               -- what you pay the shop
  selling_price numeric not null,            -- your marked-up price
  stock_status text check (stock_status in ('in_stock','low_stock','out_of_stock')) default 'in_stock',
  active boolean default true,
  created_at timestamptz default now()
)

merchant_products (                          -- a merchant's curated storefront
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid references merchants(id),
  product_id uuid references products(id),
  added_at timestamptz default now(),
  unique(merchant_id, product_id)
)

orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references products(id),
  customer_name text,
  customer_phone text not null,
  delivery_address text,
  quantity int default 1,
  amount numeric not null,                   -- selling_price * quantity
  merchant_id uuid references merchants(id), -- null = organic sale
  referral_code_used text,
  status text check (status in (
    'pending_payment','paid','sourcing','out_for_delivery','delivered','cancelled','refunded'
  )) default 'pending_payment',
  mpesa_receipt text,
  created_at timestamptz default now(),
  delivered_at timestamptz
)

order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id),
  status text,
  changed_by uuid references profiles(id),
  changed_at timestamptz default now()
)

commissions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id) unique,
  merchant_id uuid references merchants(id),
  amount numeric not null,
  status text check (status in ('pending','eligible','paid','voided')) default 'pending',
  paid_at timestamptz
)

payouts (
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid references merchants(id),
  amount numeric not null,
  commission_ids uuid[],                     -- batch of commissions covered
  mpesa_transaction_id text,
  paid_at timestamptz default now()
)

referral_clicks (                            -- attribution + analytics
  id uuid primary key default gen_random_uuid(),
  merchant_id uuid references merchants(id),
  product_id uuid references products(id),
  session_id text,
  converted boolean default false,
  clicked_at timestamptz default now()
)

disputes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references orders(id),
  raised_by uuid references profiles(id),
  reason text,
  status text check (status in ('open','resolved','rejected')) default 'open',
  created_at timestamptz default now()
)
```

Use **Row Level Security** aggressively: merchants only read their own `merchant_products`, `commissions`, `payouts`; customers only see their own orders; admin role bypasses via a service-role policy.

---

## 3. Attribution & Referral System (the critical piece)

A till number alone tells you nothing. The link has to carry the attribution:

1. Merchant clicks "Share" on a product in their dashboard → generates:
   `yourdomain.com/p/{product-slug}?ref={merchant_referral_code}`
2. Landing page reads `ref` param → stores it in a cookie/localStorage (e.g. `ref_code`, 7-day expiry) → logs a row in `referral_clicks`.
3. Customer may browse a bit before buying — attribution persists via the cookie, not just the initial click.
4. At checkout, the order is created with `merchant_id` resolved from the stored `ref_code` (if present and unexpired). No ref code = organic sale, `merchant_id` is null.
5. Daraja STK push is triggered **per order**, not per till generically — so the payment confirmation webhook updates that specific `order_id`.
6. Mark the matching `referral_clicks` row `converted = true` for merchant-facing analytics (clicks vs. conversions — useful for them to see what's working).

**Fraud guardrails to build in from day one:**
- A merchant cannot be the `customer_phone` on their own referred order (block self-referral commission farming).
- Rate-limit STK push requests per phone number to stop retry abuse.
- Commission only moves to `eligible` after `delivered`, never at `paid` — protects you from refunded/cancelled orders.

---

## 4. Public Marketplace

- Product grid with category filters, search, price sort.
- Product detail page: images, description, price, stock status, "Buy Now."
- Checkout: name, phone, delivery address → Daraja STK push → order confirmation page.
- No login required to browse or buy (lower friction) — account only needed to track order status, optional at MVP.
- Order status lookup by phone number (simple, no auth) so customers can check "where's my delivery" without an account.

---

## 5. Merchant Dashboard

- **Onboarding:** signup → phone OTP verification → `pending` status → admin approval → `approved`.
- **My Store:** browse the full marketplace catalog, toggle products "on/off" for their personal storefront (populates `merchant_products`). This is the filter you described.
- **Share tools:** per-product shareable link + WhatsApp deep-link button (`wa.me/?text=...`) prefilled with product name + link.
- **Performance tab:**
  - Total sales count, total commission earned, total paid out, pending balance.
  - Per-product breakdown: clicks → conversions → revenue generated.
  - Simple line/bar chart (Recharts, which you've already used on PK Hardware) of sales over time.
- **Order tracking:** list of orders they referred, with live status (paid/sourcing/delivered), since merchants will get asked "where's my delivery" by their customers too.

---

## 6. Admin Dashboard

- **Shops:** CRUD for supplier shops, reliability notes.
- **Products:** CRUD, set cost price / selling price (margin shown live), stock status, category, images (Supabase Storage).
- **Orders (core daily workflow):** kanban-style view by status — `paid → sourcing → out_for_delivery → delivered`. Clicking an order shows customer info, merchant (if referred), amount, commission owed.
- **Merchants:** approve/suspend, view performance leaderboard, adjust commission rate per merchant (enables future tiering — e.g. 10% standard, 12% for top performers).
- **Commissions & Payouts:** list of `eligible` commissions ready to pay, batch-select → mark paid (manual M-Pesa send at MVP, Daraja B2C automation later since you've already built C2B for PK Hardware).
- **Disputes:** queue of merchant-raised commission disputes with order context to resolve.
- **Analytics:** best-selling products, dead stock, top merchants, average fulfillment time.

---

## 7. Payments

- **Customer → Platform:** Daraja C2B STK Push, one push per `order_id`, webhook updates `orders.status = 'paid'` and stores `mpesa_receipt`.
- **Platform → Merchant:** manual till/send-money at MVP (you already have the till number set up); automate with Daraja B2C once volume justifies it — same pattern you used for PK Hardware's system, just reversed direction.
- Reconcile daily: sum of `paid` orders should match Daraja transaction log — catch missed webhooks early.

---

## 8. Recommended Additional Features

- **Merchant leaderboard** — public or dashboard-visible ranking by sales/commission. Cheap to build, strong gamification lever for a commission-driven platform.
- **WhatsApp order notifications** — "Your order has been confirmed / is out for delivery" via WhatsApp Cloud API or even simple template SMS (Africa's Talking) if WhatsApp API approval takes time.
- **Product ratings/reviews** — builds trust for organic marketplace buyers who arrive with no merchant vouching for them.
- **Tiered commission rates** — reward top merchants with a higher %, cheap retention lever once you have data.
- **Low-stock/out-of-stock auto-hide** — prevents merchants sharing links for things you can't fulfill, which is a fast way to lose merchant trust.
- **Delivery zone tagging** — even a simple "Nakuru / Nairobi / Other" tag on products/orders helps you plan logistics before you formalize a delivery partner.
- **Referral link QR codes** — useful for merchants who sell face-to-face (market stalls, boda riders) rather than purely on WhatsApp.

---

## 9. Build Roadmap

| Phase | Focus |
|---|---|
| 0 | Supabase schema + auth + role-based RLS; basic admin CRUD for shops/products |
| 1 | Public marketplace: browse, product detail, cart-less "Buy Now" checkout |
| 2 | Daraja C2B integration: STK push per order, webhook, order status pipeline |
| 3 | Merchant signup/approval, "My Store" product selection, referral link generation, cookie-based attribution |
| 4 | Merchant dashboard: performance tab, order tracking, WhatsApp share tool |
| 5 | Admin dashboard: order kanban, commission engine, manual payouts, merchant management |
| 6 | Notifications (WhatsApp/SMS), reviews, leaderboard, dispute flow |
| 7 (future) | Daraja B2C automated payouts, tiered commissions, token/wholesale tier, delivery partner integration |

---

## 10. Key Risks to Design Around

- **Attribution disputes** — solved structurally by cookie + order-level tracking, not manual "who referred you" questions.
- **Margin compression** — markup must always cover commission + Daraja transaction fees; build a live margin check into the admin product form so you never list something unprofitable by accident.
- **Fulfillment bottleneck** — you are the single point of sourcing/delivery at MVP; the order kanban view exists specifically so this doesn't become invisible chaos as volume grows.
- **Merchant trust** — payout speed is the biggest lever for merchant retention; even manual payouts should happen same-day or next-day, not batched weekly.
