'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Users,
  ShoppingBag,
  Clock,
  CheckCircle,
  AlertTriangle,
  ArrowLeft,
  Settings,
  Database,
  Truck,
  Plus,
  Trash2,
  Edit2,
  FileText,
  DollarSign,
  Tag,
  Building,
  Image as ImageIcon,
  Sparkles,
  LogOut,
  TrendingUp,
  Bold,
  Italic,
  Heading,
  Quote,
  Link2,
  List,
} from 'lucide-react';
import {
  getProducts,
  getProductsForAdmin,
  getCategories,
  getShops,
  isSupabaseConfigured,
  createProduct,
  createCategory,
  createShop,
  getProfile,
  getMerchantsForAdmin,
  updateProduct,
} from '@/lib/db';
import { supabase } from '@/lib/supabase';
import { Product, Category, Shop, Order } from '@/lib/mock-data';

interface AdminMerchant {
  id: string;
  referral_code: string;
  commission_rate: number;
  status: 'pending' | 'approved' | 'suspended';
  full_name?: string;
  phone?: string;
  total_sales_count: number;
  total_commission_earned: number;
  total_commission_paid: number;
}

export default function AdminDashboard() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'catalog' | 'merchants' | 'performance' | 'orders'>('catalog');
  
  // Auth state
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [adminName, setAdminName] = useState<string>('');
  
  // Data lists
  const [merchants, setMerchants] = useState<AdminMerchant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  
  // UI states
  const [loading, setLoading] = useState<boolean>(true);
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [showAddProductForm, setShowAddProductForm] = useState<boolean>(false);
  const [showAddCategoryModal, setShowAddCategoryModal] = useState<boolean>(false);
  const [showAddShopModal, setShowAddShopModal] = useState<boolean>(false);

  // Form: Add Product
  const [prodName, setProdName] = useState<string>('');
  const [prodSlug, setProdSlug] = useState<string>('');
  const [prodDesc, setProdDesc] = useState<string>('');
  const [prodImages, setProdImages] = useState<string[]>([]);
  const [prodCostPrice, setProdCostPrice] = useState<string>('');
  const [prodSellingPrice, setProdSellingPrice] = useState<string>('');
  const [prodCategoryId, setProdCategoryId] = useState<string>('');
  const [prodShopId, setProdShopId] = useState<string>('');
  const [prodStockStatus, setProdStockStatus] = useState<'in_stock' | 'low_stock' | 'out_of_stock'>('in_stock');
  const [prodActive, setProdActive] = useState<boolean>(true);
  const [prodDeliveryTime, setProdDeliveryTime] = useState<string>('3-5 working days');
  const [isSavingProduct, setIsSavingProduct] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  // Form: Add Category
  const [catName, setCatName] = useState<string>('');
  const [catSlug, setCatSlug] = useState<string>('');
  const [isSavingCategory, setIsSavingCategory] = useState<boolean>(false);

  // Form: Add Shop
  const [shopName, setShopName] = useState<string>('');
  const [shopPhone, setShopPhone] = useState<string>('');
  const [shopLocation, setShopLocation] = useState<string>('');
  const [shopNotes, setShopNotes] = useState<string>('');
  const [isSavingShop, setIsSavingShop] = useState<boolean>(false);

  // 1. Check Admin Session on mount
  useEffect(() => {
    async function verifyAdminAuth() {
      if (!isSupabaseConfigured()) {
        setAuthChecking(false);
        return;
      }
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) {
          router.push('/admin/login');
          return;
        }

        const profile = await getProfile(session.user.id);
        if (!profile || profile.role !== 'admin') {
          await supabase.auth.signOut();
          router.push('/admin/login');
          return;
        }

        setAdminName(profile.full_name);
        setIsAdmin(true);
        loadAdminData();
      } catch (err) {
        console.error('Admin verification error:', err);
        router.push('/admin/login');
      } finally {
        setAuthChecking(false);
      }
    }

    verifyAdminAuth();
  }, []);

  async function loadAdminData() {
    setLoading(true);
    try {
      const [allProducts, allCategories, allShops, allMerchants, { data: allOrders }] = await Promise.all([
        getProductsForAdmin(),
        getCategories(),
        getShops(),
        getMerchantsForAdmin(),
        supabase.from('orders').select('*').order('created_at', { ascending: false }),
      ]);
      setProducts(allProducts);
      setCategories(allCategories);
      setShops(allShops);
      setMerchants(allMerchants);
      setOrders(allOrders || []);
    } catch (err) {
      console.error('Error loading admin data:', err);
    } finally {
      setLoading(false);
    }
  }

  // Auto-generate slugs
  useEffect(() => {
    const slug = prodName
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setProdSlug(slug);
  }, [prodName]);

  useEffect(() => {
    const slug = catName
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '');
    setCatSlug(slug);
  }, [catName]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const uploadPromises = Array.from(files).map(async (file) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to upload image.');
      }
      return data.url as string;
    });

    try {
      const urls = await Promise.all(uploadPromises);
      setProdImages(prev => [...prev, ...urls]);
    } catch (err: any) {
      alert(err.message || 'Error uploading file(s).');
    } finally {
      setIsUploading(false);
    }
  };

  const handleStartEdit = (product: Product) => {
    setEditingProductId(product.id);
    setProdName(product.name);
    setProdSlug(product.slug);
    setProdDesc(product.description || '');
    setProdImages(product.images || []);
    setProdCostPrice(product.cost_price.toString());
    setProdSellingPrice(product.selling_price.toString());
    setProdCategoryId(product.category_id || '');
    setProdShopId(product.shop_id || '');
    setProdStockStatus(product.stock_status);
    setProdActive(product.active);
    setProdDeliveryTime(product.delivery_time || '3-5 working days');
    setShowAddProductForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Submit Product Form
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName || !prodSlug || !prodCostPrice || !prodSellingPrice || !prodCategoryId || !prodShopId) {
      alert('Please fill out all required fields.');
      return;
    }

    const cost = parseFloat(prodCostPrice);
    const selling = parseFloat(prodSellingPrice);
    
    if (isNaN(cost) || isNaN(selling)) {
      alert('Prices must be valid numbers.');
      return;
    }

    if (selling < cost) {
      alert('Warning: Selling price cannot be lower than cost price.');
      return;
    }

    setIsSavingProduct(true);

    const productPayload = {
      shop_id: prodShopId,
      category_id: prodCategoryId,
      name: prodName,
      slug: prodSlug,
      description: prodDesc,
      images: prodImages.length > 0 ? prodImages : ['https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80'],
      cost_price: cost,
      selling_price: selling,
      stock_status: prodStockStatus,
      active: prodActive,
      delivery_time: prodDeliveryTime,
    };

    try {
      if (editingProductId) {
        // Edit mode
        const updated = await updateProduct(editingProductId, productPayload);
        if (updated) {
          setProducts(prev => prev.map(p => p.id === editingProductId ? updated : p));
          alert('Product updated successfully!');
          
          // Reset form
          setProdName('');
          setProdSlug('');
          setProdDesc('');
          setProdImages([]);
          setProdCostPrice('');
          setProdSellingPrice('');
          setProdStockStatus('in_stock');
          setProdActive(true);
          setProdDeliveryTime('3-5 working days');
          setEditingProductId(null);
          setShowAddProductForm(false);
        } else {
          alert('Failed to update product in database.');
        }
      } else {
        // Create mode
        const created = await createProduct(productPayload);
        if (created) {
          setProducts(prev => [created, ...prev]);
          alert('Product added successfully!');
          
          // Reset form
          setProdName('');
          setProdSlug('');
          setProdDesc('');
          setProdImages([]);
          setProdCostPrice('');
          setProdSellingPrice('');
          setProdStockStatus('in_stock');
          setProdActive(true);
          setProdDeliveryTime('3-5 working days');
          setShowAddProductForm(false);
        } else {
          alert('Failed to save product in database.');
        }
      }
    } catch (err) {
      console.error(err);
      alert('Error saving product.');
    } finally {
      setIsSavingProduct(false);
    }
  };

  // Submit Category Form
  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName || !catSlug) return;

    setIsSavingCategory(true);
    try {
      const created = await createCategory({ name: catName, slug: catSlug });
      if (created) {
        setCategories(prev => [...prev, created]);
        setProdCategoryId(created.id);
        setCatName('');
        setCatSlug('');
        setShowAddCategoryModal(false);
        alert('Category created successfully!');
      } else {
        alert('Failed to save category.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingCategory(false);
    }
  };

  // Submit Shop Form
  const handleAddShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopName || !shopPhone || !shopLocation) return;

    setIsSavingShop(true);
    try {
      const created = await createShop({
        name: shopName,
        contact_phone: shopPhone,
        location: shopLocation,
        notes: shopNotes,
      });
      if (created) {
        setShops(prev => [...prev, created]);
        setProdShopId(created.id);
        setShopName('');
        setShopPhone('');
        setShopLocation('');
        setShopNotes('');
        setShowAddShopModal(false);
        alert('Supplier Shop created successfully!');
      } else {
        alert('Failed to save supplier shop.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingShop(false);
    }
  };

  // Update Merchant Status
  const handleUpdateStatus = async (refId: string, newStatus: 'pending' | 'approved' | 'suspended') => {
    try {
      setMerchants(prev =>
        prev.map(m => (m.id === refId ? { ...m, status: newStatus } : m))
      );

      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateMerchantStatus',
          payload: { id: refId, status: newStatus }
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        alert('Error updating status in database: ' + errData.error);
      } else {
        alert(`Merchant status updated to ${newStatus}`);
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Update Order Status (Fulfillment)
  const handleUpdateOrderStatus = async (orderId: string, newStatus: Order['status']) => {
    try {
      const res = await fetch('/api/admin/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'updateOrderStatus',
          payload: {
            id: orderId,
            status: newStatus,
            deliveredAt: newStatus === 'delivered' ? new Date().toISOString() : null
          }
        })
      });

      if (!res.ok) {
        const errData = await res.json();
        alert('Failed to update order status: ' + errData.error);
        return;
      }

      setOrders(prev =>
        prev.map(o => (o.id === orderId ? { ...o, status: newStatus } : o))
      );

      alert(`Order status updated to ${newStatus}`);
    } catch (err) {
      console.error(err);
    }
  };

  // Handle Logout
  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      router.push('/admin/login');
    } catch (err) {
      console.error('Logout error:', err);
    }
  };

  if (authChecking) {
    return (
      <div className="flex-1 flex items-center justify-center bg-white py-20 min-h-screen">
        <div className="text-center">
          <div className="h-10 w-10 border-4 border-[#ea580c] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-zinc-500">Authenticating access...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return null; // Redirect handled by useEffect
  }

  // Margin Check calculation
  const costVal = parseFloat(prodCostPrice);
  const sellVal = parseFloat(prodSellingPrice);
  const profitMargin = !isNaN(costVal) && !isNaN(sellVal) ? sellVal - costVal : 0;
  const profitMarginPercent = !isNaN(costVal) && sellVal > 0 ? (profitMargin / sellVal) * 100 : 0;
  const isMarginHealthy = profitMarginPercent >= 10;

  return (
    <div className="flex-1 bg-zinc-50 py-12 px-4 sm:px-6 lg:px-8 min-h-screen text-zinc-900">
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10 border-b border-zinc-200 pb-6">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-[#ea580c]">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-zinc-950">Admin Dashboard</h1>
              <p className="text-xs text-zinc-500 mt-1">
                Welcome back, <strong className="text-[#ea580c]">{adminName || 'Supervisor'}</strong> | Database-powered console.
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg border border-zinc-200 hover:bg-zinc-100 text-zinc-500 hover:text-[#ea580c] transition-all cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {/* Database Sync Banner */}
        <div className="border border-zinc-200 bg-white p-4 rounded-2xl mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm">
          <div className="flex items-center gap-3 text-xs">
            <div className="h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-zinc-500">
              Supabase Status: <strong className="text-zinc-900">Active Production Database</strong>
            </span>
          </div>
          <div className="flex gap-4 text-xs text-zinc-500">
            <span>Categories: <strong className="text-zinc-900">{categories.length}</strong></span>
            <span>Products: <strong className="text-zinc-900">{products.length}</strong></span>
            <span>Shops: <strong className="text-zinc-900">{shops.length}</strong></span>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex gap-2 overflow-x-auto border-b border-zinc-200 pb-4 mb-8 whitespace-nowrap scrollbar-none">
          <button
            onClick={() => setActiveTab('catalog')}
            className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              activeTab === 'catalog'
                ? 'bg-[#ea580c] text-white shadow-md'
                : 'bg-white text-zinc-500 hover:text-zinc-900 border border-zinc-200'
            }`}
          >
            Manage Catalog ({products.length})
          </button>
          <button
            onClick={() => setActiveTab('merchants')}
            className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              activeTab === 'merchants'
                ? 'bg-[#ea580c] text-white shadow-md'
                : 'bg-white text-zinc-500 hover:text-zinc-900 border border-zinc-200'
            }`}
          >
            Verification Queue ({merchants.filter(m => m.status === 'pending').length} pending)
          </button>
          <button
            onClick={() => setActiveTab('performance')}
            className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              activeTab === 'performance'
                ? 'bg-[#ea580c] text-white shadow-md'
                : 'bg-white text-zinc-500 hover:text-zinc-900 border border-zinc-200'
            }`}
          >
            Merchant Performance ({merchants.length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`px-5 py-2.5 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
              activeTab === 'orders'
                ? 'bg-[#ea580c] text-white shadow-md'
                : 'bg-white text-zinc-500 hover:text-zinc-900 border border-zinc-200'
            }`}
          >
            Orders Fulfillment ({orders.length})
          </button>
        </div>

        {/* ========================================== */}
        {/* 1. CATALOG TAB */}
        {/* ========================================== */}
        {activeTab === 'catalog' && (
          <div className="flex flex-col gap-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-zinc-950">Marketplace Products</h3>
                <p className="text-xs text-zinc-500 mt-1">Add, update, or remove active products in the store.</p>
              </div>
              <button
                onClick={() => {
                  if (showAddProductForm) {
                    setShowAddProductForm(false);
                    setEditingProductId(null);
                    setProdName('');
                    setProdSlug('');
                    setProdDesc('');
                    setProdImages([]);
                    setProdCostPrice('');
                    setProdSellingPrice('');
                    setProdStockStatus('in_stock');
                    setProdActive(true);
                  } else {
                    setShowAddProductForm(true);
                  }
                }}
                className="bg-[#ea580c] hover:bg-orange-700 text-white font-bold px-4 py-2.5 text-xs rounded-xl flex items-center gap-1.5 cursor-pointer transition-all shadow-sm"
              >
                <Plus className="h-4 w-4" /> {showAddProductForm ? 'Close Form' : 'Add Product'}
              </button>
            </div>

            {/* Restructured Add Product Form - Matching photo layout */}
            {showAddProductForm && (
              <form onSubmit={handleAddProduct} className="flex flex-col gap-8 mb-10">
                {/* Form Header */}
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-zinc-200 pb-6">
                  <div>
                    <h2 className="text-2xl font-black text-zinc-950">{editingProductId ? 'Edit Product' : 'Add New Product'}</h2>
                    <p className="text-xs text-zinc-500 mt-1">
                      You can see all sales analysis results more clearly and completely
                    </p>
                  </div>
                  <div className="flex gap-3 self-stretch sm:self-auto justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddProductForm(false);
                        setEditingProductId(null);
                        setProdName('');
                        setProdSlug('');
                        setProdDesc('');
                        setProdImages([]);
                        setProdCostPrice('');
                        setProdSellingPrice('');
                        setProdStockStatus('in_stock');
                        setProdActive(true);
                      }}
                      className="px-5 py-2.5 border border-zinc-200 rounded-xl text-xs font-bold text-zinc-650 hover:bg-zinc-50 cursor-pointer transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingProduct}
                      className="px-5 py-2.5 bg-[#ea580c] hover:bg-orange-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition-all shadow-sm"
                    >
                      {isSavingProduct ? 'Saving...' : editingProductId ? 'Update Product' : 'Save'}
                    </button>
                  </div>
                </div>

                {/* Form Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Left Column: Sidebar Cards */}
                  <div className="flex flex-col gap-6">
                    {/* Thumbnail & Gallery Card */}
                    <div className="bg-white border border-zinc-200 p-6 rounded-3xl shadow-sm">
                      <h3 className="text-sm font-black text-zinc-950 mb-4">Product Images</h3>
                      
                      <input
                        type="file"
                        id="product-image-file"
                        accept="image/*"
                        className="hidden"
                        multiple
                        onChange={handleImageUpload}
                      />
                      
                      {/* Main Preview (First Image) */}
                      <label
                        htmlFor="product-image-file"
                        className="aspect-square border-2 border-dashed border-zinc-200 rounded-2xl flex flex-col items-center justify-center overflow-hidden bg-zinc-50 hover:bg-zinc-100/50 cursor-pointer transition-all mb-4 p-2 relative group"
                      >
                        {isUploading ? (
                          <div className="text-center">
                            <span className="h-8 w-8 border-2 border-[#ea580c] border-t-transparent rounded-full animate-spin block mx-auto mb-2"></span>
                            <span className="text-[10px] text-zinc-500 font-bold block">Uploading...</span>
                          </div>
                        ) : prodImages.length > 0 ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={prodImages[0]}
                              alt="Product cover preview"
                              className="max-h-full max-w-full object-contain rounded-xl"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-all">
                              <span className="text-white text-xs font-bold bg-[#ea580c] px-3 py-1.5 rounded-lg shadow-sm">Add / Upload More</span>
                            </div>
                            <span className="absolute top-3 left-3 bg-[#ea580c] text-white text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded shadow">Cover</span>
                          </>
                        ) : (
                          <div className="text-center p-4">
                            <ImageIcon className="h-10 w-10 text-zinc-300 mx-auto mb-2 group-hover:text-[#ea580c] transition-colors" />
                            <span className="text-[10px] text-zinc-500 font-bold block">Click to upload from device</span>
                            <span className="text-[8px] text-zinc-400 font-medium block mt-1">Select one or more photos</span>
                          </div>
                        )}
                      </label>
                      
                      {/* Thumbnails Gallery Grid */}
                      {prodImages.length > 0 && (
                        <div className="mb-4">
                          <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-wider block mb-2">Gallery ({prodImages.length} images)</span>
                          <div className="grid grid-cols-4 gap-2">
                            {prodImages.map((url, i) => (
                              <div key={i} className="relative aspect-square border border-zinc-200 rounded-lg overflow-hidden bg-zinc-50 group/thumb">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={url}
                                  alt={`Thumb ${i}`}
                                  className="h-full w-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => setProdImages(prev => prev.filter((_, idx) => idx !== i))}
                                  className="absolute top-0.5 right-0.5 h-4 w-4 bg-red-650 hover:bg-red-700 text-white rounded-full flex items-center justify-center text-[10px] font-bold shadow-sm transition-colors cursor-pointer"
                                  title="Remove image"
                                >
                                  &times;
                                </button>
                                {i === 0 && (
                                  <span className="absolute bottom-0 inset-x-0 bg-[#ea580c] text-white text-[8px] text-center font-black uppercase py-0.5">Cover</span>
                                )}
                              </div>
                            ))}
                            {/* Small plus selector in the grid */}
                            <label
                              htmlFor="product-image-file"
                              className="aspect-square border border-dashed border-zinc-300 hover:border-[#ea580c] rounded-lg flex flex-col items-center justify-center cursor-pointer bg-zinc-50 hover:bg-zinc-100/50 transition-all text-zinc-400 hover:text-[#ea580c]"
                            >
                              <span className="text-sm font-black">+</span>
                              <span className="text-[8px] font-bold">Add</span>
                            </label>
                          </div>
                        </div>
                      )}
                      
                      <div className="mb-4">
                        <label
                          htmlFor="product-image-file"
                          className="w-full py-2.5 px-4 bg-white hover:bg-zinc-50 text-zinc-700 font-bold text-xs border border-zinc-200 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-sm"
                        >
                          Select Image Files
                        </label>
                      </div>
                      <span className="text-[10px] text-zinc-400 text-center font-medium mt-2 block leading-relaxed">
                        Set the product images. Drag-and-drop or select multiple. PNG, JPG, JPEG accepted.
                      </span>
                    </div>

                    {/* Status Card */}
                    <div className="bg-white border border-zinc-200 p-6 rounded-3xl shadow-sm">
                      <div className="flex justify-between items-center mb-4">
                        <h3 className="text-sm font-black text-zinc-950">Status</h3>
                        <span className={`h-2.5 w-2.5 rounded-full ${prodActive ? 'bg-emerald-500' : 'bg-zinc-300'} animate-pulse`}></span>
                      </div>
                      <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                        Set Status
                      </label>
                      <select
                        value={prodActive ? 'active' : 'draft'}
                        onChange={(e) => setProdActive(e.target.value === 'active')}
                        className="w-full px-4 py-3 text-xs rounded-xl border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                      >
                        <option value="active">Published</option>
                        <option value="draft">Draft / Hidden</option>
                      </select>
                    </div>

                    {/* Product Details Card */}
                    <div className="bg-white border border-zinc-200 p-6 rounded-3xl shadow-sm flex flex-col gap-5">
                      <h3 className="text-sm font-black text-zinc-950 mb-1">Product Details</h3>
                      
                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider">
                            Categories
                          </label>
                          <button
                            type="button"
                            onClick={() => setShowAddCategoryModal(true)}
                            className="text-xs text-[#ea580c] hover:text-orange-700 font-bold flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" /> Create
                          </button>
                        </div>
                        <select
                          required
                          value={prodCategoryId}
                          onChange={(e) => setProdCategoryId(e.target.value)}
                          className="w-full px-4 py-3 text-xs rounded-xl border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                        >
                          <option value="">Select Category</option>
                          {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <div className="flex justify-between items-center mb-2">
                          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider">
                            Supplier Shop
                          </label>
                          <button
                            type="button"
                            onClick={() => setShowAddShopModal(true)}
                            className="text-xs text-[#ea580c] hover:text-orange-700 font-bold flex items-center gap-0.5 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" /> Register
                          </button>
                        </div>
                        <select
                          required
                          value={prodShopId}
                          onChange={(e) => setProdShopId(e.target.value)}
                          className="w-full px-4 py-3 text-xs rounded-xl border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                        >
                          <option value="">Select Supplier Shop</option>
                          {shops.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} ({s.location})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                          Stock Status
                        </label>
                        <select
                          value={prodStockStatus}
                          onChange={(e) => setProdStockStatus(e.target.value as any)}
                          className="w-full px-4 py-3 text-xs rounded-xl border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                        >
                          <option value="in_stock">In Stock</option>
                          <option value="low_stock">Low Stock</option>
                          <option value="out_of_stock">Out Of Stock</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                          Delivery Time
                        </label>
                        <select
                          value={prodDeliveryTime}
                          onChange={(e) => setProdDeliveryTime(e.target.value)}
                          className="w-full px-4 py-3 text-xs rounded-xl border border-zinc-200 bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                        >
                          <option value="3-5 working days">3-5 working days</option>
                          <option value="10-25 working days">10-25 working days (Overseas)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Main Form Area */}
                  <div className="lg:col-span-2 flex flex-col gap-6">
                    {/* Tab Navigation Mockup */}
                    <div className="flex border-b border-zinc-200 pb-2 gap-6 text-sm font-bold">
                      <span className="text-[#ea580c] border-b-2 border-[#ea580c] pb-2 cursor-default">General</span>
                      <span className="text-zinc-400 cursor-default hover:text-zinc-650 transition-colors">Advance</span>
                    </div>

                    {/* General Section */}
                    <div className="bg-white border border-zinc-200 p-6 sm:p-8 rounded-3xl shadow-sm flex flex-col gap-6">
                      <h3 className="text-base font-black text-zinc-950">General</h3>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div>
                          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                            Product Name
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="e.g. AeroBeat ANC Earbuds"
                            value={prodName}
                            onChange={(e) => setProdName(e.target.value)}
                            className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                          />
                          <span className="text-[10px] text-zinc-400 mt-1.5 font-medium block">
                            A product name is required and recommended to be unique.
                          </span>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                            Product Slug (URL Path)
                          </label>
                          <input
                            type="text"
                            required
                            placeholder="aerobeat-anc-earbuds"
                            value={prodSlug}
                            onChange={(e) => setProdSlug(e.target.value)}
                            className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-500 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                          Description
                        </label>
                        {/* Mock Text Editor Toolbar */}
                        <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border border-b-0 border-zinc-200 bg-zinc-50 rounded-t-xl text-zinc-500 select-none">
                          <button type="button" className="p-1 hover:bg-zinc-200 rounded cursor-pointer transition-colors"><Bold className="h-3.5 w-3.5" /></button>
                          <button type="button" className="p-1 hover:bg-zinc-200 rounded cursor-pointer transition-colors"><Italic className="h-3.5 w-3.5" /></button>
                          <button type="button" className="p-1 hover:bg-zinc-200 rounded cursor-pointer transition-colors"><Heading className="h-3.5 w-3.5" /></button>
                          <button type="button" className="p-1 hover:bg-zinc-200 rounded cursor-pointer transition-colors"><Quote className="h-3.5 w-3.5" /></button>
                          <button type="button" className="p-1 hover:bg-zinc-200 rounded cursor-pointer transition-colors"><Link2 className="h-3.5 w-3.5" /></button>
                          <button type="button" className="p-1 hover:bg-zinc-200 rounded cursor-pointer transition-colors"><ImageIcon className="h-3.5 w-3.5" /></button>
                          <button type="button" className="p-1 hover:bg-zinc-200 rounded cursor-pointer transition-colors"><List className="h-3.5 w-3.5" /></button>
                        </div>
                        <textarea
                          rows={4}
                          required
                          placeholder="Product description and shipping highlights..."
                          value={prodDesc}
                          onChange={(e) => setProdDesc(e.target.value)}
                          className="w-full px-4 py-3 text-sm rounded-b-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all resize-none"
                        />
                        <span className="text-[10px] text-zinc-400 mt-2 font-medium block leading-relaxed">
                          If you unsure regarding your size, please click the size chart button and browse through the chart to find your correct measurements. For more details, kindly add our Customer Service to consult further.
                        </span>
                        <span className="text-[10px] text-zinc-400 mt-1 font-semibold block">
                          Set a description to the product for better visibility.
                        </span>
                      </div>
                    </div>

                    {/* Pricing Section */}
                    <div className="bg-white border border-zinc-200 p-6 sm:p-8 rounded-3xl shadow-sm flex flex-col gap-6">
                      <h3 className="text-base font-black text-zinc-950">Pricing</h3>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 items-start">
                        <div>
                          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                            Cost Price (Ksh)
                          </label>
                          <input
                            type="number"
                            required
                            placeholder="Supplier cost"
                            value={prodCostPrice}
                            onChange={(e) => setProdCostPrice(e.target.value)}
                            className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                          />
                          <span className="text-[10px] text-zinc-400 mt-1 font-medium block">
                            Set supplier cost price.
                          </span>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                            Selling Price (Ksh)
                          </label>
                          <input
                            type="number"
                            required
                            placeholder="Retail price"
                            value={prodSellingPrice}
                            onChange={(e) => setProdSellingPrice(e.target.value)}
                            className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                          />
                          <span className="text-[10px] text-zinc-400 mt-1 font-medium block">
                            Set product price
                          </span>
                        </div>

                        <div>
                          <span className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-2">
                            Margin Analysis
                          </span>
                          <div className={`p-3 rounded-xl border text-xs h-[46px] flex items-center justify-between font-bold ${
                            !prodCostPrice || !prodSellingPrice
                              ? 'bg-zinc-50 border-zinc-200 text-zinc-400'
                              : isMarginHealthy
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-red-50 border-red-200 text-red-700'
                          }`}>
                            <span>Margin: Ksh {profitMargin.toLocaleString()}</span>
                            <span>({profitMarginPercent.toFixed(1)}%)</span>
                          </div>
                        </div>
                      </div>

                      <div>
                        <span className="block text-xs font-bold text-zinc-500 uppercase tracking-wider mb-3">
                          Discount Type
                        </span>
                        <div className="flex flex-wrap gap-4">
                          <label className="flex items-center gap-2 text-xs font-bold text-zinc-700 bg-orange-50 border border-orange-200 px-4 py-2.5 rounded-xl cursor-pointer">
                            <input type="radio" name="discount" defaultChecked className="text-[#ea580c] focus:ring-orange-500" />
                            <span>No Discount</span>
                          </label>
                          <label className="flex items-center gap-2 text-xs font-semibold text-zinc-500 border border-zinc-200 px-4 py-2.5 rounded-xl cursor-pointer hover:bg-zinc-50">
                            <input type="radio" name="discount" className="text-zinc-500" />
                            <span>Percentage %</span>
                          </label>
                          <label className="flex items-center gap-2 text-xs font-semibold text-zinc-500 border border-zinc-200 px-4 py-2.5 rounded-xl cursor-pointer hover:bg-zinc-50">
                            <input type="radio" name="discount" className="text-zinc-500" />
                            <span>Fixed Price</span>
                          </label>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* Products List */}
            {products.length === 0 ? (
              <div className="bg-white border border-zinc-200 p-12 text-center rounded-2xl shadow-sm">
                <ShoppingBag className="h-10 w-10 text-zinc-600 mx-auto mb-3" />
                <p className="text-sm text-zinc-500">No products found in database.</p>
              </div>
            ) : (
              <div className="bg-white overflow-hidden rounded-2xl border border-zinc-200 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm text-zinc-600">
                    <thead className="bg-zinc-50 text-xs font-bold text-zinc-900 uppercase border-b border-zinc-200">
                      <tr>
                        <th className="px-6 py-4">Product details</th>
                        <th className="px-6 py-4">Category</th>
                        <th className="px-6 py-4">Cost Price</th>
                        <th className="px-6 py-4">Selling Price</th>
                        <th className="px-6 py-4">Status</th>
                        <th className="px-6 py-4">Active</th>
                        <th className="px-6 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {products.map((product) => {
                        const cat = categories.find((c) => c.id === product.category_id);
                        return (
                          <tr key={product.id} className="hover:bg-zinc-50 transition-all">
                            <td className="px-6 py-4 flex items-center gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={product.images && product.images[0] ? product.images[0] : 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&q=80'}
                                alt={product.name}
                                className="h-10 w-10 rounded-lg object-cover bg-zinc-100 border border-zinc-200"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <h4 className="text-sm font-bold text-zinc-900 truncate max-w-[170px]">{product.name}</h4>
                                  {product.delivery_time === '10-25 working days' && (
                                    <span className="bg-blue-50 text-blue-700 border border-blue-200 text-[8px] font-black px-1.5 py-0.5 rounded leading-none uppercase">
                                      Overseas
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-zinc-500 block truncate max-w-[200px]">{product.slug}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-zinc-600 font-medium">{cat?.name || 'Unassigned'}</td>
                            <td className="px-6 py-4">Ksh {product.cost_price.toLocaleString()}</td>
                            <td className="px-6 py-4 font-bold text-zinc-900">Ksh {product.selling_price.toLocaleString()}</td>
                            <td className="px-6 py-4">
                              <span className={`badge-stock badge-${product.stock_status}`}>
                                {product.stock_status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-6 py-4">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                product.active
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-zinc-100 text-zinc-500 border border-zinc-200'
                              }`}>
                                {product.active ? 'ACTIVE' : 'DRAFT'}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right">
                              <button
                                onClick={() => handleStartEdit(product)}
                                className="inline-flex p-1.5 text-zinc-500 hover:text-[#ea580c] hover:bg-orange-50 border border-transparent hover:border-orange-100 rounded-lg transition-all cursor-pointer"
                                title="Edit Product"
                              >
                                <Edit2 className="h-4.5 w-4.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================== */}
        {/* 2. MERCHANTS TAB */}
        {/* ========================================== */}
        {activeTab === 'merchants' && (
          <div className="bg-white border border-zinc-200 p-6 rounded-2xl shadow-sm">
            <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2 mb-6">
              <Users className="h-4 w-4 text-[#ea580c]" /> Verification Pending Queue
            </h3>

            {merchants.filter(m => m.status === 'pending').length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-6">No pending merchant applications.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {merchants.filter(m => m.status === 'pending').map((merchant) => (
                  <div key={merchant.id} className="bg-zinc-50 border border-zinc-200 p-5 rounded-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <h4 className="text-sm font-bold text-zinc-900">{merchant.full_name || 'Merchant'}</h4>
                      <p className="text-xs text-zinc-500 mt-1">
                        Code: <strong className="text-[#ea580c]">{merchant.referral_code}</strong> | Phone: {merchant.phone || 'N/A'}
                      </p>
                    </div>

                    <div className="flex gap-2 self-stretch sm:self-auto justify-end pt-3 sm:pt-0">
                      <button
                        onClick={() => handleUpdateStatus(merchant.id, 'approved')}
                        className="px-4 py-2 rounded bg-emerald-600/10 hover:bg-emerald-600 border border-emerald-500/20 text-emerald-400 hover:text-white transition-all text-xs font-bold cursor-pointer"
                      >
                        Approve Merchant
                      </button>
                      <button
                        onClick={() => handleUpdateStatus(merchant.id, 'suspended')}
                        className="px-4 py-2 rounded bg-red-600/10 hover:bg-red-600 border border-red-500/20 text-red-400 hover:text-white transition-all text-xs font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================== */}
        {/* 3. PERFORMANCE TAB (All Merchants Monitoring) */}
        {/* ========================================== */}
        {activeTab === 'performance' && (
          <div className="flex flex-col gap-6">
            <div>
              <h3 className="text-lg font-bold text-zinc-950">Merchant Metrics Dashboard</h3>
              <p className="text-xs text-zinc-500 mt-1">
                Monitor performance metrics, lifetime earnings, and referrals across all registered storefronts.
              </p>
            </div>

            {merchants.length === 0 ? (
              <div className="bg-white border border-zinc-200 p-12 text-center rounded-2xl shadow-sm">
                <Users className="h-10 w-10 text-zinc-400 mx-auto mb-3" />
                <p className="text-sm text-zinc-500">No merchants registered in system.</p>
              </div>
            ) : (
              <div className="bg-white overflow-hidden rounded-2xl border border-zinc-200 shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-sm text-zinc-600">
                    <thead className="bg-zinc-50 text-xs font-bold text-zinc-900 uppercase border-b border-zinc-200">
                      <tr>
                        <th className="px-6 py-4">Merchant Name</th>
                        <th className="px-6 py-4">Code</th>
                        <th className="px-6 py-4">Sales Referred</th>
                        <th className="px-6 py-4">Commissions Earned</th>
                        <th className="px-6 py-4">Commissions Paid</th>
                        <th className="px-6 py-4">Account Status</th>
                        <th className="px-6 py-4">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {merchants.map((merchant) => (
                        <tr key={merchant.id} className="hover:bg-zinc-50 transition-all">
                          <td className="px-6 py-4">
                            <h4 className="text-sm font-bold text-zinc-900">{merchant.full_name || 'Generic Store'}</h4>
                            <span className="text-[10px] text-zinc-500 block">{merchant.phone || 'No phone'}</span>
                          </td>
                          <td className="px-6 py-4">
                            <strong className="text-[#ea580c] tracking-wider font-mono">{merchant.referral_code}</strong>
                          </td>
                          <td className="px-6 py-4 font-bold text-zinc-900">
                            {merchant.total_sales_count} sales
                          </td>
                          <td className="px-6 py-4 text-emerald-600 font-semibold">
                            Ksh {merchant.total_commission_earned.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 text-zinc-600">
                            Ksh {merchant.total_commission_paid.toLocaleString()}
                          </td>
                          <td className="px-6 py-4 uppercase text-xs font-bold">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] ${
                              merchant.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : merchant.status === 'pending'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}>
                              {merchant.status}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex gap-2">
                              {merchant.status !== 'approved' && (
                                <button
                                  onClick={() => handleUpdateStatus(merchant.id, 'approved')}
                                  className="px-2 py-1 rounded bg-emerald-600/10 hover:bg-emerald-600 text-emerald-400 hover:text-white transition-all text-xs font-bold cursor-pointer"
                                >
                                  Approve
                                </button>
                              )}
                              {merchant.status !== 'suspended' && (
                                <button
                                  onClick={() => handleUpdateStatus(merchant.id, 'suspended')}
                                  className="px-2 py-1 rounded bg-red-600/10 hover:bg-red-600 text-red-400 hover:text-white transition-all text-xs font-bold cursor-pointer"
                                >
                                  Suspend
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================== */}
        {/* 4. ORDERS TAB */}
        {/* ========================================== */}
        {activeTab === 'orders' && (
          <div className="bg-white border border-zinc-200 p-6 rounded-2xl shadow-sm">
            <h3 className="text-base font-bold text-zinc-950 flex items-center gap-2 mb-6">
              <Truck className="h-4 w-4 text-emerald-600" /> Fulfillment pipeline
            </h3>

            {orders.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-6">No orders placed in system yet.</p>
            ) : (
              <div className="flex flex-col gap-4">
                {orders.map((order) => {
                  const product = products.find(p => p.id === order.product_id);
                  const merch = merchants.find(m => m.id === order.merchant_id);
                  
                  return (
                    <div key={order.id} className="bg-zinc-50 p-5 rounded-xl border border-zinc-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-bold text-zinc-400 uppercase font-mono">{order.id}</span>
                          <span className="text-[10px] font-bold bg-orange-50 border border-orange-200 text-[#ea580c] px-2 py-0.5 rounded uppercase">
                            {order.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-xs mt-2">
                          <p className="font-bold text-zinc-900 text-sm">{product?.name || 'Product'}</p>
                          <p className="text-zinc-500 mt-1">Customer: {order.customer_name} ({order.customer_phone})</p>
                          <p className="text-zinc-500">Address: {order.delivery_address}</p>
                          <p className="text-[#ea580c] font-extrabold mt-1 text-sm">Ksh {order.amount.toLocaleString()}</p>
                          {merch && (
                            <p className="text-[10px] text-purple-400 mt-1.5">
                              Referred by: <strong>{merch.full_name} ({merch.referral_code})</strong>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Order status updates */}
                      <div className="flex gap-2 self-stretch sm:self-auto justify-end pt-3 sm:pt-0 shrink-0">
                        {order.status === 'paid' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'sourcing')}
                            className="px-4 py-2 rounded bg-white border border-zinc-200 hover:border-[#ea580c] text-xs text-zinc-600 transition-all cursor-pointer font-semibold"
                          >
                            Mark Sourced
                          </button>
                        )}
                        {order.status === 'sourcing' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'out_for_delivery')}
                            className="px-4 py-2 rounded bg-zinc-900 border border-white/5 hover:border-indigo-500 text-xs text-zinc-300 transition-all cursor-pointer font-semibold"
                          >
                            Dispatch Rider
                          </button>
                        )}
                        {order.status === 'out_for_delivery' && (
                          <button
                            onClick={() => handleUpdateOrderStatus(order.id, 'delivered')}
                            className="px-4 py-2 rounded bg-emerald-600/10 hover:bg-emerald-600 border border-emerald-500/20 text-emerald-400 hover:text-white text-xs transition-all cursor-pointer font-bold"
                          >
                            Mark Delivered
                          </button>
                        )}
                        {order.status === 'pending_payment' && (
                          <span className="text-xs text-zinc-500 italic py-2">Awaiting payment</span>
                        )}
                        {order.status === 'delivered' && (
                          <span className="text-xs text-emerald-400 font-bold py-2 flex items-center gap-1">
                            <span>✓</span> Completed & Delivered
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>

      {/* MODAL: ADD CATEGORY */}
      {showAddCategoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-zinc-200 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-zinc-950 mb-4 flex items-center gap-2">
              <Tag className="h-4.5 w-4.5 text-[#ea580c]" /> Create New Category
            </h3>
            
            <form onSubmit={handleAddCategory} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Smart Watches"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Category Slug
                </label>
                <input
                  type="text"
                  required
                  placeholder="smart-watches"
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-zinc-50 text-zinc-500 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                />
              </div>

              <div className="flex gap-3 justify-end border-t border-zinc-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setShowAddCategoryModal(false)}
                  className="px-4 py-2 border border-zinc-200 rounded-xl text-xs text-zinc-600 hover:bg-zinc-50 cursor-pointer transition-all font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCategory}
                  className="px-4 py-2 bg-[#ea580c] hover:bg-orange-700 text-white font-bold rounded-xl text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-all"
                >
                  {isSavingCategory ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD SUPPLIER SHOP */}
      {showAddShopModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-zinc-200 p-6 shadow-2xl">
            <h3 className="text-base font-bold text-zinc-950 mb-4 flex items-center gap-2">
              <Building className="h-4.5 w-4.5 text-[#ea580c]" /> Register Supplier Shop
            </h3>
            
            <form onSubmit={handleAddShop} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Shop Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Nairobi Wholesalers"
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="0712345678"
                    value={shopPhone}
                    onChange={(e) => setShopPhone(e.target.value)}
                    className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                    Location
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Nairobi"
                    value={shopLocation}
                    onChange={(e) => setShopLocation(e.target.value)}
                    className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-2">
                  Supplier Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Additional delivery parameters..."
                  value={shopNotes}
                  onChange={(e) => setShopNotes(e.target.value)}
                  className="w-full px-4 py-3 text-sm rounded-xl border border-zinc-200 bg-white text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-orange-500/30 focus:border-orange-400 transition-all resize-none"
                />
              </div>

              <div className="flex gap-3 justify-end border-t border-zinc-100 pt-4 mt-2">
                <button
                  type="button"
                  onClick={() => setShowAddShopModal(false)}
                  className="px-4 py-2 border border-zinc-200 rounded-xl text-xs text-zinc-650 hover:bg-zinc-50 cursor-pointer transition-all font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingShop}
                  className="px-4 py-2 bg-[#ea580c] hover:bg-orange-700 text-white font-bold rounded-xl text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 transition-all shadow-sm"
                >
                  {isSavingShop ? 'Saving...' : 'Register'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
