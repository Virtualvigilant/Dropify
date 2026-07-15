-- Supabase/Postgres Database Schema for Merchant-Driven Dropship Marketplace

-- Enable UUID extension if not already enabled
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Profiles (extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  phone TEXT UNIQUE NOT NULL,
  role TEXT CHECK (role IN ('customer', 'merchant', 'admin')) DEFAULT 'customer',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- 2. Merchants
CREATE TABLE IF NOT EXISTS public.merchants (
  id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  referral_code TEXT UNIQUE NOT NULL,
  status TEXT CHECK (status IN ('pending', 'approved', 'suspended')) DEFAULT 'pending',
  commission_rate NUMERIC DEFAULT 0.10,
  total_sales_count INT DEFAULT 0,
  total_commission_earned NUMERIC DEFAULT 0.0,
  total_commission_paid NUMERIC DEFAULT 0.0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.merchants ENABLE ROW LEVEL SECURITY;

-- 3. Shops (Suppliers)
CREATE TABLE IF NOT EXISTS public.shops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  contact_phone TEXT,
  location TEXT,
  reliability_score NUMERIC CHECK (reliability_score >= 0.0 AND reliability_score <= 5.0) DEFAULT 5.0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;

-- 4. Categories
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT UNIQUE NOT NULL,
  slug TEXT UNIQUE NOT NULL
);

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- 5. Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id UUID REFERENCES public.shops(id) ON DELETE SET NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  images TEXT[] DEFAULT '{}',
  cost_price NUMERIC NOT NULL CHECK (cost_price >= 0.0),
  selling_price NUMERIC NOT NULL CHECK (selling_price >= 0.0),
  stock_status TEXT CHECK (stock_status IN ('in_stock', 'low_stock', 'out_of_stock')) DEFAULT 'in_stock',
  active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- 6. Merchant Products (Curated Storefront)
CREATE TABLE IF NOT EXISTS public.merchant_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (merchant_id, product_id)
);

ALTER TABLE public.merchant_products ENABLE ROW LEVEL SECURITY;

-- 7. Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID REFERENCES public.products(id) ON DELETE RESTRICT,
  customer_name TEXT,
  customer_phone TEXT NOT NULL,
  delivery_address TEXT,
  quantity INT DEFAULT 1 CHECK (quantity > 0),
  amount NUMERIC NOT NULL CHECK (amount >= 0.0),
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE SET NULL,
  referral_code_used TEXT,
  checkout_request_id TEXT,
  status TEXT CHECK (status IN (
    'pending_payment', 'paid', 'sourcing', 'out_for_delivery', 'delivered', 'cancelled', 'refunded'
  )) DEFAULT 'pending_payment',
  mpesa_receipt TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  delivered_at TIMESTAMPTZ
);

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

-- 8. Order Status History
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  changed_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;

-- 9. Commissions
CREATE TABLE IF NOT EXISTS public.commissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount >= 0.0),
  status TEXT CHECK (status IN ('pending', 'eligible', 'paid', 'voided')) DEFAULT 'pending',
  paid_at TIMESTAMPTZ
);

ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;

-- 10. Payouts
CREATE TABLE IF NOT EXISTS public.payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE CASCADE,
  amount NUMERIC NOT NULL CHECK (amount >= 0.0),
  commission_ids UUID[] NOT NULL,
  mpesa_transaction_id TEXT,
  paid_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;

-- 11. Referral Clicks
CREATE TABLE IF NOT EXISTS public.referral_clicks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id UUID REFERENCES public.merchants(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE CASCADE,
  session_id TEXT,
  converted BOOLEAN DEFAULT FALSE,
  clicked_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.referral_clicks ENABLE ROW LEVEL SECURITY;

-- 12. Disputes
CREATE TABLE IF NOT EXISTS public.disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE,
  raised_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reason TEXT,
  status TEXT CHECK (status IN ('open', 'resolved', 'rejected')) DEFAULT 'open',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;


-- INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products(slug);
CREATE INDEX IF NOT EXISTS idx_merchants_ref_code ON public.merchants(referral_code);
CREATE INDEX IF NOT EXISTS idx_orders_customer_phone ON public.orders(customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_merchant_id ON public.orders(merchant_id);
CREATE INDEX IF NOT EXISTS idx_orders_checkout_request_id ON public.orders(checkout_request_id);
CREATE INDEX IF NOT EXISTS idx_commissions_merchant_id ON public.commissions(merchant_id);
CREATE INDEX IF NOT EXISTS idx_referral_clicks_session ON public.referral_clicks(session_id);
CREATE INDEX IF NOT EXISTS idx_merchant_products_ids ON public.merchant_products(merchant_id, product_id);


-- ROW LEVEL SECURITY POLICIES (BASIC STRUCTURE)

-- Profiles
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles
  FOR SELECT USING (true);

CREATE POLICY "Users can update their own profiles" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- Products (Active products viewable by everyone, all by admin)
CREATE POLICY "Anyone can view active products" ON public.products
  FOR SELECT USING (active = true);
