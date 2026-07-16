import { supabase } from './supabase';
import { Product, Category, Shop, Order } from './mock-data';

// Helper to check if Supabase is configured
export const isSupabaseConfigured = () => {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
    process.env.NEXT_PUBLIC_SUPABASE_URL !== 'your-supabase-project-url' &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY !== 'your-supabase-anon-key'
  );
};

// 1. Get all categories
export async function getCategories(): Promise<Category[]> {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase is not configured. Returning empty categories.');
    return [];
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getCategories' })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to fetch categories.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error fetching categories from Supabase via API:', err);
    return [];
  }
}

// 1b. Get all shops
export async function getShops(): Promise<Shop[]> {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase is not configured. Returning empty shops.');
    return [];
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getShops' })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to fetch shops.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error fetching shops from Supabase via API:', err);
    return [];
  }
}

// 2. Get active products, optionally filtered by category
export async function getProducts(categoryId?: string): Promise<Product[]> {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase is not configured. Returning empty products.');
    return [];
  }
  try {
    let query = supabase.from('products').select('*').eq('active', true);
    if (categoryId) {
      query = query.eq('category_id', categoryId);
    }
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Error fetching products from Supabase:', err);
    return [];
  }
}

// 2b. Get all products for Admin (includes draft / inactive products)
export async function getProductsForAdmin(): Promise<Product[]> {
  if (!isSupabaseConfigured()) {
    console.warn('Supabase is not configured. Returning empty products.');
    return [];
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getProductsForAdmin' })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to fetch products for admin.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error fetching products for admin from Supabase via API:', err);
    return [];
  }
}

// 3. Get a single product by slug
export async function getProductBySlug(slug: string): Promise<Product | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('slug', slug)
      .single();
    if (error) throw error;
    return data;
  } catch (err) {
    console.error(`Error fetching product with slug "${slug}":`, err);
    return null;
  }
}

// 3b. Get a single product by ID
export async function getProductById(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const { data, error } = await supabase
      .from('products')
      .select('*')
      .eq('id', id)
      .single();
    if (error) throw error;
    return data;
  } catch (err) {
    console.error(`Error fetching product with ID "${id}":`, err);
    return null;
  }
}

// 4. Resolve merchant by referral code
export async function getMerchantByReferralCode(code: string): Promise<{ id: string; referral_code: string; commission_rate: number } | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const { data, error } = await supabase
      .from('merchants')
      .select('id, referral_code, commission_rate')
      .eq('referral_code', code)
      .eq('status', 'approved')
      .single();
    if (error) return null;
    return data;
  } catch (err) {
    console.error(`Error resolving merchant code "${code}" from Supabase:`, err);
    return null;
  }
}

// 4b. Get curated product IDs for a merchant storefront
export async function getCuratedProductIds(merchantId: string): Promise<string[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }
  try {
    const { data, error } = await supabase
      .from('merchant_products')
      .select('product_id')
      .eq('merchant_id', merchantId);
    if (error) throw error;
    return data.map((d: any) => d.product_id) || [];
  } catch (err) {
    console.error(`Error fetching curated products for merchant ${merchantId}:`, err);
    return [];
  }
}

// 5. Log referral click
export async function logReferralClick(
  merchantId: string,
  productId: string,
  sessionId: string
): Promise<boolean> {
  if (!isSupabaseConfigured()) {
    return false;
  }
  try {
    const { error } = await supabase.from('referral_clicks').insert({
      merchant_id: merchantId,
      product_id: productId,
      session_id: sessionId,
      converted: false,
    });
    if (error) throw error;
    return true;
  } catch (err) {
    console.error('Error logging referral click:', err);
    return false;
  }
}

// 6. Create order
export async function createOrder(orderData: {
  product_id: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  quantity: number;
  amount: number;
  merchant_id: string | null;
  referral_code_used: string | null;
}): Promise<Order | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'createOrder', payload: orderData })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to create order.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating order in Supabase via API:', err);
    return null;
  }
}

export async function createMultipleOrders(orderBatchData: {
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  orders: { product_id: string; quantity: number; amount: number }[];
  merchant_id: string | null;
  referral_code_used: string | null;
}): Promise<Order[] | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'createMultipleOrders', payload: orderBatchData })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to create orders.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating multiple orders in Supabase via API:', err);
    return null;
  }
}

// 7. Get orders by phone (order status lookup)
export async function getOrdersByPhone(phone: string): Promise<Order[]> {
  if (!isSupabaseConfigured()) {
    return [];
  }
  try {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('customer_phone', phone)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  } catch (err) {
    console.error('Error fetching orders by phone:', err);
    return [];
  }
}

// ==========================================
// DB WRITE OPERATIONS FOR CATALOG MANAGEMENT
// ==========================================

// 8. Create Product
export async function createProduct(productData: {
  shop_id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string;
  images: string[];
  cost_price: number;
  selling_price: number;
  stock_status: 'in_stock' | 'low_stock' | 'out_of_stock';
  active: boolean;
  delivery_time?: string;
}): Promise<Product | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'createProduct', payload: productData })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to create product.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating product in Supabase via API:', err);
    return null;
  }
}

// 9. Create Category
export async function createCategory(categoryData: {
  name: string;
  slug: string;
}): Promise<Category | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'createCategory', payload: categoryData })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to create category.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating category in Supabase via API:', err);
    return null;
  }
}

// 10. Create Shop (Supplier)
export async function createShop(shopData: {
  name: string;
  contact_phone: string;
  location: string;
  notes?: string;
}): Promise<Shop | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'createShop', payload: shopData })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to create shop.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error creating shop in Supabase via API:', err);
    return null;
  }
}

// 11. Get Profile
export async function getProfile(userId: string): Promise<{ id: string; full_name: string; phone: string; role: string } | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    if (error) throw error;
    return data;
  } catch (err) {
    console.error('Error fetching profile:', err);
    return null;
  }
}

// 12. Get Merchant Details
export async function getMerchantDetails(merchantId: string): Promise<{ id: string; referral_code: string; commission_rate: number; status: string } | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getMerchantDetails', payload: { id: merchantId } })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to fetch merchant details.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error fetching merchant details via API:', err);
    return null;
  }
}

// 13. Get all merchants with performance stats for Admin View
export async function getMerchantsForAdmin(): Promise<any[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'getMerchantsForAdmin' })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to fetch admin merchants.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error fetching admin merchants via API:', err);
    return [];
  }
}

// 14. Update Product
export async function updateProduct(productId: string, productData: {
  shop_id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string;
  images: string[];
  cost_price: number;
  selling_price: number;
  stock_status: 'in_stock' | 'low_stock' | 'out_of_stock';
  active: boolean;
  delivery_time?: string;
}): Promise<any | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'updateProduct', payload: { id: productId, data: productData } })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to update product.');
    }
    return await res.json();
  } catch (err) {
    console.error('Error updating product in Supabase via API:', err);
    return null;
  }
}

// 15. Toggle Curation
export async function toggleCuration(merchantId: string, productId: string, isCurated: boolean): Promise<boolean> {
  if (!isSupabaseConfigured()) return false;
  try {
    const res = await fetch('/api/admin/catalog', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggleCuration',
        payload: { merchantId, productId, isCurated }
      })
    });
    if (!res.ok) {
      const errData = await res.json();
      throw new Error(errData.error || 'Failed to toggle curation.');
    }
    return true;
  } catch (err) {
    console.error('Error toggling curation via API:', err);
    return false;
  }
}
