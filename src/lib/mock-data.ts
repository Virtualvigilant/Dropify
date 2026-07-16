export interface Shop {
  id: string;
  name: string;
  contact_phone: string;
  location: string;
  reliability_score: number;
  notes?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Product {
  id: string;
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
}

export interface Order {
  id: string;
  product_id: string;
  customer_name: string;
  customer_phone: string;
  delivery_address: string;
  quantity: number;
  amount: number;
  merchant_id: string | null;
  referral_code_used: string | null;
  checkout_request_id?: string | null;
  status:
    | 'pending_payment'
    | 'paid'
    | 'sourcing'
    | 'out_for_delivery'
    | 'delivered'
    | 'cancelled'
    | 'refunded';
  mpesa_receipt?: string;
  created_at: string;
  delivered_at?: string;
}

export const mockShops: Shop[] = [
  {
    id: 'f72daaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    name: 'Nairobi Tech Hub Suppliers',
    contact_phone: '+254712345678',
    location: 'Luthuli Avenue, Nairobi',
    reliability_score: 4.8,
    notes: 'Primary supplier for electronics and smart accessories.',
  },
  {
    id: 'f72dbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    name: 'Amani Wellness & Lifestyle',
    contact_phone: '+254722334455',
    location: 'Mombasa Road, Nairobi',
    reliability_score: 4.5,
    notes: 'Deals in high quality massage devices and lifestyle products.',
  },
];

export const mockCategories: Category[] = [
  { id: 'cat-earphones', name: 'Earphones', slug: 'earphones' },
  { id: 'cat-men-shoes', name: 'Men Shoes', slug: 'men-shoes' },
  { id: 'cat-personal-care', name: 'Personal Care', slug: 'personal-care' },
  { id: 'cat-women-bags', name: 'Women Bags', slug: 'women-bags' },
  { id: 'cat-appliances', name: 'Appliances', slug: 'appliances' },
  { id: 'cat-phones', name: 'Phones', slug: 'phones' },
  { id: 'cat-women-accessories', name: 'Women Accessories', slug: 'women-accessories' },
  { id: 'cat-kitchen', name: 'Kitchen', slug: 'kitchen' },
  { id: 'cat-refurbished-phones', name: 'Refurbished Phones', slug: 'refurbished-phones' },
  { id: 'cat-laptops-tablets', name: 'Laptops & Tablets', slug: 'laptops-tablets' },
  { id: 'cat-smartwatches', name: 'Smartwatches', slug: 'smartwatches' },
  { id: 'cat-beauty', name: 'Beauty', slug: 'beauty' },
  { id: 'cat-home', name: 'Home', slug: 'home' },
  { id: 'cat-health-care', name: 'Health Care', slug: 'health-care' },
  { id: 'cat-tvs', name: 'TVs', slug: 'tvs' },
  { id: 'cat-wigs-tools', name: 'Wigs and Tools', slug: 'wigs-and-tools' },
  { id: 'cat-women-shoes', name: 'Women Shoes', slug: 'women-shoes' },
  { id: 'cat-women-clothes', name: 'Women Clothes', slug: 'women-clothes' },
  { id: 'cat-men-accessories', name: 'Men Accessories', slug: 'men-accessories' },
  { id: 'cat-men-clothes', name: 'Men Clothes', slug: 'men-clothes' }
];

export const mockProducts: Product[] = [
  {
    id: 'd1111111-1111-1111-1111-111111111111',
    shop_id: 'f72daaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    category_id: 'cat-earphones',
    name: 'AeroBeat Wireless ANC Earbuds',
    slug: 'aerobeat-wireless-anc-earbuds',
    description: 'Immersive sound with active noise cancellation. 30 hours of total playtime, quick charge, and water resistance.',
    images: [
      'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?w=600&q=80',
    ],
    cost_price: 1800,
    selling_price: 3200,
    stock_status: 'in_stock',
    active: true,
  },
  {
    id: 'd2222222-2222-2222-2222-222222222222',
    shop_id: 'f72daaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    category_id: 'cat-smartwatches',
    name: 'AuraSync Smart Fitness Watch',
    slug: 'aurasync-smart-fitness-watch',
    description: 'Track your heart rate, sleep quality, and active minutes. Features an elegant curved AMOLED screen with 7 days battery life.',
    images: [
      'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?w=600&q=80',
    ],
    cost_price: 2500,
    selling_price: 4500,
    stock_status: 'in_stock',
    active: true,
  },
  {
    id: 'd3333333-3333-3333-3333-333333333333',
    shop_id: 'f72dbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    category_id: 'cat-health-care',
    name: 'TheraFlow Deep Tissue Massage Gun',
    slug: 'theraflow-deep-tissue-massage-gun',
    description: 'Professional muscle recovery device with 6 speed levels, 4 interchangeable heads, and whisper-quiet motor technology.',
    images: [
      'https://images.unsplash.com/photo-1631549448991-43a010d8e886?w=600&q=80',
    ],
    cost_price: 3500,
    selling_price: 5800,
    stock_status: 'low_stock',
    active: true,
  },
  {
    id: 'd4444444-4444-4444-4444-444444444444',
    shop_id: 'f72daaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    category_id: 'cat-appliances',
    name: 'LuminaCast Mini 4K Projector',
    slug: 'luminacast-mini-4k-projector',
    description: 'Transform any wall into a home theatre. Built-in Android TV, screen mirroring, and autofocus for crystal clear streaming.',
    images: [
      'https://images.unsplash.com/photo-1535016120720-40c646be5580?w=600&q=80',
    ],
    cost_price: 7000,
    selling_price: 11500,
    stock_status: 'in_stock',
    active: true,
    delivery_time: '10-25 working days',
  },
  {
    id: 'd5555555-5555-5555-5555-555555555555',
    shop_id: 'f72dbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    category_id: 'cat-kitchen',
    name: 'HydroPure Smart Thermos Flask',
    slug: 'hydropure-smart-thermos-flask',
    description: 'Vacuum insulated stainless steel flask with LCD touch temperature display. Keeps drinks hot for 12 hours and cold for 24.',
    images: [
      'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&q=80',
    ],
    cost_price: 1200,
    selling_price: 2200,
    stock_status: 'in_stock',
    active: true,
  },
];
