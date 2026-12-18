// Inventory report: one row per product plus roll-ups. Shared by the admin page and the exports.
// Sourced-on-request (PASABUY) items have no physical stock, so they're listed but never valued or counted.

export interface InventoryItem {
  id: string;
  sku: string | null;
  name: string;
  brand: string;
  itemType: string;
  type: 'ONHAND' | 'PASABUY';
  model: string | null;
  color: string | null;
  size: string | null;
  authenticated: boolean;
  stock: number;
  reserved: number;
  price: number;
  costPrice: number | null;
  condition?: string | null;
  createdAt: string;
}

export type StockStatus = 'In stock' | 'Fully reserved' | 'Out of stock' | 'Sourced on request';

export const available = (i: InventoryItem) => Math.max(i.stock - i.reserved, 0);

export function stockStatus(i: InventoryItem): StockStatus {
  if (i.type === 'PASABUY') return 'Sourced on request';
  if (i.stock <= 0) return 'Out of stock';
  if (i.stock - i.reserved <= 0) return 'Fully reserved';
  return 'In stock';
}

export const daysInStock = (i: InventoryItem, now = Date.now()) =>
  Math.max(Math.floor((now - new Date(i.createdAt).getTime()) / 86_400_000), 0);

export interface Rollup {
  label: string;
  items: number;
  units: number;
  reserved: number;
  available: number;
  retailValue: number;
  costValue: number;
}

export interface InventorySummary {
  products: number;
  onHandProducts: number;
  sourcedProducts: number;
  units: number;
  reserved: number;
  available: number;
  outOfStock: number;
  fullyReserved: number;
  retailValue: number; // price × units on hand
  costValue: number; // cost × units on hand (items with a cost only)
  missingCost: number; // on-hand items with stock but no cost price
  potentialProfit: number;
  marginPct: number | null;
}

const onHand = (i: InventoryItem) => i.type === 'ONHAND';

export function summarize(items: InventoryItem[]): InventorySummary {
  const stocked = items.filter((i) => onHand(i) && i.stock > 0);
  const units = stocked.reduce((s, i) => s + i.stock, 0);
  const retailValue = stocked.reduce((s, i) => s + i.price * i.stock, 0);
  const costed = stocked.filter((i) => i.costPrice != null);
  const costValue = costed.reduce((s, i) => s + (i.costPrice as number) * i.stock, 0);
  const costedRetail = costed.reduce((s, i) => s + i.price * i.stock, 0);
  const potentialProfit = costedRetail - costValue;
  return {
    products: items.length,
    onHandProducts: items.filter(onHand).length,
    sourcedProducts: items.filter((i) => !onHand(i)).length,
    units,
    reserved: stocked.reduce((s, i) => s + Math.min(i.reserved, i.stock), 0),
    available: stocked.reduce((s, i) => s + available(i), 0),
    outOfStock: items.filter((i) => stockStatus(i) === 'Out of stock').length,
    fullyReserved: items.filter((i) => stockStatus(i) === 'Fully reserved').length,
    retailValue,
    costValue,
    missingCost: stocked.length - costed.length,
    potentialProfit,
    marginPct: costedRetail > 0 ? (potentialProfit / costedRetail) * 100 : null,
  };
}

export function rollupBy(items: InventoryItem[], key: (i: InventoryItem) => string): Rollup[] {
  const map = new Map<string, Rollup>();
  for (const i of items.filter(onHand)) {
    const label = key(i) || 'Uncategorized';
    const r = map.get(label) ?? { label, items: 0, units: 0, reserved: 0, available: 0, retailValue: 0, costValue: 0 };
    const units = Math.max(i.stock, 0);
    r.items += 1;
    r.units += units;
    r.reserved += Math.min(i.reserved, units);
    r.available += available(i);
    r.retailValue += i.price * units;
    r.costValue += (i.costPrice ?? 0) * units;
    map.set(label, r);
  }
  return [...map.values()].sort((a, b) => b.retailValue - a.retailValue);
}
