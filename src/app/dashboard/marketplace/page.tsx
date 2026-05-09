'use client';

import { useEffect, useState, useCallback } from 'react';
import { marketplaceApi, farmsApi, formatCurrency } from '@/lib/api';
import type { InventoryItem, Farm } from '@/types';
import { ShoppingCart, Package, Plus, Minus, Search } from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = ['All', 'Fertilizer', 'Pesticide', 'Herbicide', 'Seeds', 'Equipment'];

interface CartItem { item: InventoryItem; qty: number; }

// Normalise inventory item — handles both camelCase and snake_case from API
function normaliseItem(r: Record<string, unknown>): InventoryItem {
  return {
    id:                String(r.id                                              ?? ''),
    name:              String(r.name                                            ?? 'Unknown item'),
    category:          String(r.category                                        ?? '—'),
    unitPrice:         Number(r.unitPrice          ?? r.unit_price              ?? 0),
    quantityAvailable: Number(r.quantityAvailable  ?? r.stock_quantity
                                                   ?? r.quantity_available      ?? 0),
    unit:              String(r.unit                                            ?? 'unit'),
    supplierId:        String(r.supplierId          ?? r.supplier_id            ?? ''),
    supplierName:      String(r.supplierName        ?? r.supplier               ?? '—'),
    isAvailable:       Boolean(r.isAvailable        ?? r.is_available
                                                    ?? (Number(r.quantityAvailable ?? r.stock_quantity ?? 1) > 0)),
  };
}

// Normalise farm — handles both camelCase and snake_case
function normaliseFarm(r: Record<string, unknown>): Farm {
  return {
    id:                  String(r.id                                            ?? ''),
    farmerId:            String(r.farmerId          ?? r.farmer_id              ?? ''),
    farmerName:          String(r.farmerName        ?? r.farmer_name            ?? ''),
    name:                String(r.name                                          ?? ''),
    state:               String(r.state                                         ?? ''),
    lga:                 String(r.lga                                           ?? ''),
    sizeHectares:        Number(r.sizeHectares      ?? r.size_hectares          ?? 0),
    cropType:            String(r.cropType          ?? r.crop_type              ?? '—'),
    soilType:            String(r.soilType          ?? r.soil_type              ?? '—'),
    irrigationType:      String(r.irrigationType    ?? r.irrigation_type        ?? '—'),
    latitude:            Number(r.latitude                                      ?? 0),
    longitude:           Number(r.longitude                                     ?? 0),
    ndvi:                Number(r.ndvi              ?? r.ndvi_score             ?? 0),
    lastSatelliteUpdate: String(r.lastSatelliteUpdate ?? r.last_satellite       ?? ''),
    createdAt:           String(r.createdAt         ?? r.created_at             ?? ''),
  };
}

export default function MarketplacePage() {
  const [inventory,    setInventory]    = useState<InventoryItem[]>([]);
  const [farms,        setFarms]        = useState<Farm[]>([]);
  const [cart,         setCart]         = useState<CartItem[]>([]);
  const [category,     setCategory]     = useState('All');
  const [search,       setSearch]       = useState('');
  const [selectedFarm, setSelectedFarm] = useState('');
  const [loading,      setLoading]      = useState(true);
  const [ordering,     setOrdering]     = useState(false);
  const [page,         setPage]         = useState(1);
  const [total,        setTotal]        = useState(0);
  const pageSize = 12;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [invRes, farmsRes] = await Promise.allSettled([
        marketplaceApi.inventory({ page, pageSize, category: category !== 'All' ? category : undefined }),
        farmsApi.list({ pageSize: 50 }),
      ]);

      if (invRes.status === 'fulfilled') {
        const raw = (invRes.value.data.data.items as unknown as Record<string, unknown>[]);
        let items = raw.map(normaliseItem).filter(i => i.id); // drop rows with no ID
        if (search) {
          const q = search.toLowerCase();
          items = items.filter(i =>
            i.name.toLowerCase().includes(q) ||
            i.supplierName.toLowerCase().includes(q)
          );
        }
        setInventory(items);
        setTotal(invRes.value.data.data.totalCount);
      }

      if (farmsRes.status === 'fulfilled') {
        const rawFarms = (farmsRes.value.data.data.items as unknown as Record<string, unknown>[])
          .map(normaliseFarm)
          .filter(f => f.id);
        setFarms(rawFarms);
        if (rawFarms.length > 0 && !selectedFarm) setSelectedFarm(rawFarms[0].id);
      }
    } catch {}
    setLoading(false);
  }, [page, category, search, selectedFarm]);

  useEffect(() => { load(); }, [load]);

  const addToCart = (item: InventoryItem) => {
    setCart(prev => {
      const existing = prev.find(c => c.item.id === item.id);
      if (existing) return prev.map(c => c.item.id === item.id ? { ...c, qty: c.qty + 1 } : c);
      return [...prev, { item, qty: 1 }];
    });
    toast.success(`${item.name} added to cart`);
  };

  const updateQty = (itemId: string, delta: number) => {
    setCart(prev =>
      prev.map(c => c.item.id === itemId ? { ...c, qty: Math.max(0, c.qty + delta) } : c)
          .filter(c => c.qty > 0)
    );
  };

  const cartTotal = cart.reduce((sum, c) => sum + c.item.unitPrice * c.qty, 0);

  const placeOrder = async () => {
    if (!selectedFarm)   return toast.error('Select a farm first');
    if (cart.length === 0) return toast.error('Cart is empty');
    setOrdering(true);
    try {
      await marketplaceApi.createOrder({
        farmId: selectedFarm,
        items: cart.map(c => ({ inventoryItemId: c.item.id, quantity: c.qty })),
      });
      toast.success('Order placed successfully! ✓');
      setCart([]);
    } catch { toast.error('Failed to place order'); }
    setOrdering(false);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold" style={{ color: 'var(--text-primary)' }}>
          Marketplace
        </h1>
        <p className="text-sm mt-0.5" style={{ color: 'var(--text-muted)' }}>
          Order agricultural inputs and equipment
        </p>
      </div>

      <div className="flex gap-4">
        {/* Main content */}
        <div className="flex-1 space-y-4">
          {/* Filters */}
          <div className="card p-4 flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-40">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} />
              <input className="input pl-9" placeholder="Search products…"
                value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} />
            </div>
            <select className="input w-auto" value={category}
              onChange={e => { setCategory(e.target.value); setPage(1); }}>
              {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Product grid */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {loading ? (
              Array(9).fill(0).map((_, i) => (
                <div key={`skeleton-${i}`} className="card p-4 space-y-2">
                  <div className="skeleton h-4 w-3/4 rounded" />
                  <div className="skeleton h-3 w-1/2 rounded" />
                  <div className="skeleton h-8 w-full rounded mt-4" />
                </div>
              ))
            ) : inventory.length === 0 ? (
              <div className="col-span-3 text-center py-12">
                <Package className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p style={{ color: 'var(--text-muted)' }}>No products found</p>
              </div>
            ) : inventory.map((item, idx) => {
              // Use id as key; fall back to index if somehow still empty after normalise
              const itemKey = item.id || `item-${idx}`;
              const inCart  = cart.find(c => c.item.id === item.id);
              const outOfStock = !item.isAvailable || item.quantityAvailable === 0;

              return (
                <div key={itemKey} className="card p-4 flex flex-col">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1 min-w-0 mr-2">
                      <div className="font-medium text-sm leading-tight" style={{ color: 'var(--text-primary)' }}>
                        {item.name}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {item.supplierName}
                      </div>
                    </div>
                    <span className="badge badge-green text-xs flex-shrink-0">{item.category}</span>
                  </div>

                  <div className="flex-1" />

                  <div className="mt-3 flex items-end justify-between">
                    <div>
                      <div className="font-display font-semibold text-base" style={{ color: 'var(--text-primary)' }}>
                        {formatCurrency(item.unitPrice)}
                      </div>
                      <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                        per {item.unit} · {item.quantityAvailable} avail
                      </div>
                    </div>

                    {inCart ? (
                      <div className="flex items-center gap-1">
                        <button onClick={() => updateQty(item.id, -1)}
                          className="w-6 h-6 rounded flex items-center justify-center hover:bg-[var(--bg-elevated)]"
                          style={{ border: '1px solid var(--border)' }}>
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
                          {inCart.qty}
                        </span>
                        <button onClick={() => updateQty(item.id, 1)}
                          className="w-6 h-6 rounded flex items-center justify-center hover:bg-[var(--bg-elevated)]"
                          style={{ border: '1px solid var(--border)' }}>
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button onClick={() => addToCart(item)}
                        disabled={outOfStock}
                        className="btn-primary text-xs py-1.5 px-2.5 disabled:opacity-40">
                        <Plus className="w-3 h-3" />
                        {outOfStock ? 'Out of stock' : 'Add'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {total > pageSize && (
            <div className="flex items-center justify-between">
              <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
              </span>
              <div className="flex gap-2">
                <button className="btn-secondary py-1 px-3 text-xs"
                  onClick={() => setPage(p => p - 1)} disabled={page === 1}>Previous</button>
                <button className="btn-secondary py-1 px-3 text-xs"
                  onClick={() => setPage(p => p + 1)} disabled={page * pageSize >= total}>Next</button>
              </div>
            </div>
          )}
        </div>

        {/* Cart sidebar */}
        <div className="w-64 flex-shrink-0">
          <div className="card p-4 sticky top-4">
            <div className="flex items-center gap-2 mb-3">
              <ShoppingCart className="w-4 h-4" style={{ color: 'var(--accent-green)' }} />
              <h3 className="font-display font-medium text-sm" style={{ color: 'var(--text-primary)' }}>
                Cart ({cart.length})
              </h3>
            </div>

            {/* Farm selector */}
            <div className="mb-3">
              <label className="label">Deliver to farm</label>
              <select className="input text-xs" value={selectedFarm}
                onChange={e => setSelectedFarm(e.target.value)}>
                {farms.length === 0
                  ? <option value="">No farms available</option>
                  : farms.map((f, i) => (
                      <option key={f.id || `farm-${i}`} value={f.id}>{f.name}</option>
                    ))
                }
              </select>
            </div>

            {cart.length === 0 ? (
              <div className="text-center py-6">
                <Package className="w-6 h-6 mx-auto mb-2 opacity-30" />
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Your cart is empty</p>
              </div>
            ) : (
              <>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {cart.map(({ item, qty }, i) => (
                    <div key={item.id || `cart-${i}`} className="flex items-center justify-between text-xs">
                      <div className="flex-1 min-w-0">
                        <div className="truncate" style={{ color: 'var(--text-secondary)' }}>{item.name}</div>
                        <div style={{ color: 'var(--text-muted)' }}>
                          {qty} × {formatCurrency(item.unitPrice)}
                        </div>
                      </div>
                      <div className="font-medium ml-2 flex-shrink-0" style={{ color: 'var(--text-primary)' }}>
                        {formatCurrency(item.unitPrice * qty)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t mt-3 pt-3" style={{ borderColor: 'var(--border)' }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>Total</span>
                    <span className="font-display font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {formatCurrency(cartTotal)}
                    </span>
                  </div>
                  <button onClick={placeOrder} disabled={ordering}
                    className="btn-primary w-full justify-center text-sm">
                    {ordering ? 'Placing…' : 'Place Order'}
                  </button>
                  <button onClick={() => setCart([])}
                    className="btn-ghost w-full justify-center text-xs mt-1">
                    Clear cart
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
