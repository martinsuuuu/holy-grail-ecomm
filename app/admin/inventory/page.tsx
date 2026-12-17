'use client';

import { useEffect, useMemo, useState } from 'react';
import { FileSpreadsheet, FileText, Search } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { exportInventoryToExcel, exportInventoryToPdf } from '@/lib/inventoryExport';
import { available, daysInStock, rollupBy, stockStatus, summarize, type InventoryItem, type StockStatus } from '@/lib/inventoryReport';

const th = 'text-left px-4 py-2.5 text-[11px] font-semibold text-stone-500 uppercase tracking-wide whitespace-nowrap';
const thR = th.replace('text-left', 'text-right');
const td = 'px-4 py-2.5 text-sm text-espresso whitespace-nowrap';
const tdR = td + ' text-right';

const STATUS_STYLE: Record<StockStatus, string> = {
  'In stock': 'bg-emerald-50 text-emerald-700',
  'Fully reserved': 'bg-amber-50 text-amber-700',
  'Out of stock': 'bg-red-50 text-red-700',
  'Sourced on request': 'bg-stone-100 text-stone-600',
};

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-2xl border border-stone-200/70 shadow-soft p-4">
      <p className="text-[11px] uppercase tracking-wide text-stone-500">{label}</p>
      <p className="text-xl font-display font-bold text-espresso mt-1">{value}</p>
      {sub && <p className="text-xs text-stone-400 mt-0.5">{sub}</p>}
    </div>
  );
}

function Rollup({ title, rows }: { title: string; rows: ReturnType<typeof rollupBy> }) {
  return (
    <div className="bg-white rounded-2xl shadow-soft border border-stone-200/70 overflow-hidden">
      <div className="px-5 py-3 border-b border-stone-100">
        <h2 className="font-display font-semibold text-espresso text-sm">{title}</h2>
      </div>
      <div className="overflow-x-auto max-h-72 overflow-y-auto">
        <table className="w-full">
          <thead className="bg-stone-50 sticky top-0">
            <tr>
              <th className={th}>{title.replace('By ', '')}</th>
              <th className={thR}>Products</th>
              <th className={thR}>Units</th>
              <th className={thR}>Available</th>
              <th className={thR}>Retail value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((r) => (
              <tr key={r.label}>
                <td className={td}>{r.label}</td>
                <td className={tdR}>{r.items}</td>
                <td className={tdR}>{r.units}</td>
                <td className={tdR}>{r.available}</td>
                <td className={tdR}>{formatCurrency(r.retailValue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminInventoryPage() {
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('all');
  const [itemType, setItemType] = useState('all');
  const [status, setStatus] = useState<'all' | StockStatus>('all');

  useEffect(() => {
    fetch('/api/admin/inventory')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setItems)
      .catch(() => setError('Could not load the inventory.'));
  }, []);

  const brands = useMemo(() => [...new Set((items ?? []).map((i) => i.brand).filter(Boolean))].sort(), [items]);
  const itemTypes = useMemo(() => [...new Set((items ?? []).map((i) => i.itemType).filter(Boolean))].sort(), [items]);

  const filtered = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return (items ?? []).filter((i) => {
      if (brand !== 'all' && i.brand !== brand) return false;
      if (itemType !== 'all' && i.itemType !== itemType) return false;
      if (status !== 'all' && stockStatus(i) !== status) return false;
      const hay = [i.name, i.sku, i.brand, i.itemType, i.model, i.color].join(' ').toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }, [items, search, brand, itemType, status]);

  const s = useMemo(() => summarize(filtered), [filtered]);
  const byBrand = useMemo(() => rollupBy(filtered, (i) => i.brand), [filtered]);
  const byType = useMemo(() => rollupBy(filtered, (i) => i.itemType), [filtered]);
  const isFiltered = brand !== 'all' || itemType !== 'all' || status !== 'all' || search.trim() !== '';

  if (error) return <div className="p-8 text-sm text-red-600">{error}</div>;
  if (!items) return <div className="p-8 text-sm text-stone-500">Loading inventory…</div>;

  return (
    <div className="p-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-2xl font-display font-bold text-espresso">Inventory Report</h1>
          <p className="text-stone-500 text-sm mt-1">
            {filtered.length} of {items.length} products{isFiltered ? ' (filtered — exports use the filtered list)' : ''}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => exportInventoryToExcel(filtered)}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-40 transition-colors"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
          </button>
          <button
            onClick={() => exportInventoryToPdf(filtered)}
            disabled={filtered.length === 0}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border border-stone-200 text-stone-600 hover:bg-stone-50 disabled:opacity-40 transition-colors"
          >
            <FileText className="h-3.5 w-3.5" /> PDF
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <Stat label="Units on hand" value={String(s.units)} sub={`${s.available} available · ${s.reserved} reserved`} />
        <Stat label="Value at retail" value={formatCurrency(s.retailValue)} sub={`${s.onHandProducts} on-hand products`} />
        <Stat label="Value at cost" value={formatCurrency(s.costValue)} sub={s.missingCost ? `${s.missingCost} items missing a cost` : 'All items costed'} />
        <Stat
          label="Potential profit"
          value={formatCurrency(s.potentialProfit)}
          sub={s.marginPct == null ? 'No cost data' : `${s.marginPct.toFixed(1)}% margin`}
        />
        <Stat label="Out of stock" value={String(s.outOfStock)} />
        <Stat label="Fully reserved" value={String(s.fullyReserved)} />
        <Stat label="Sourced on request" value={String(s.sourcedProducts)} sub="Not counted in stock or value" />
        <Stat label="Products listed" value={String(s.products)} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mb-6">
        <Rollup title="By Brand" rows={byBrand} />
        <Rollup title="By Item Type" rows={byType} />
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-3 bg-white rounded-2xl border border-stone-200/70 p-3">
        <div className="relative flex-1 min-w-[14rem]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, SKU, brand, model, color…"
            className="input-field text-sm py-1.5 pl-9 w-full"
          />
        </div>
        <select value={brand} onChange={(e) => setBrand(e.target.value)} className="input-field text-sm py-1.5">
          <option value="all">All brands</option>
          {brands.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select value={itemType} onChange={(e) => setItemType(e.target.value)} className="input-field text-sm py-1.5">
          <option value="all">All item types</option>
          {itemTypes.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value as 'all' | StockStatus)} className="input-field text-sm py-1.5">
          <option value="all">All statuses</option>
          {(Object.keys(STATUS_STYLE) as StockStatus[]).map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
      </div>

      <div className="bg-white rounded-2xl shadow-soft border border-stone-200/70 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-stone-50">
              <tr>
                <th className={th}>SKU</th>
                <th className={th}>Product</th>
                <th className={th}>Brand</th>
                <th className={th}>Type</th>
                <th className={th}>Status</th>
                <th className={thR}>Stock</th>
                <th className={thR}>Avail.</th>
                <th className={thR}>SRP</th>
                <th className={thR}>Cost</th>
                <th className={thR}>Days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.map((i) => {
                const st = stockStatus(i);
                const sourced = i.type === 'PASABUY';
                return (
                  <tr key={i.id}>
                    <td className={td + ' text-stone-500'}>{i.sku ?? '—'}</td>
                    <td className={td + ' max-w-[22rem] truncate'}>{i.name}</td>
                    <td className={td}>{i.brand || '—'}</td>
                    <td className={td}>{i.itemType || '—'}</td>
                    <td className={td}>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_STYLE[st]}`}>{st}</span>
                    </td>
                    <td className={tdR}>{sourced ? '—' : i.stock}</td>
                    <td className={tdR}>{sourced ? '—' : available(i)}</td>
                    <td className={tdR}>{formatCurrency(i.price)}</td>
                    <td className={tdR}>{i.costPrice == null ? '—' : formatCurrency(i.costPrice)}</td>
                    <td className={tdR}>{daysInStock(i)}</td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr><td colSpan={10} className="px-4 py-8 text-center text-sm text-stone-400">No products match.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
