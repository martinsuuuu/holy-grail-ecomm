import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { products } from '@/db/schema';
import { desc } from 'drizzle-orm';

export const dynamic = 'force-dynamic';

// Inventory report data. Includes cost prices, so admin-only (staff don't see money figures).
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rows = await db
    .select({
      id: products.id,
      sku: products.sku,
      name: products.name,
      brand: products.category,
      itemType: products.itemType,
      type: products.type,
      model: products.model,
      color: products.color,
      condition: products.condition,
      size: products.size,
      authenticated: products.authenticated,
      stock: products.stock,
      reserved: products.reserved,
      price: products.price,
      costPrice: products.costPrice,
      createdAt: products.createdAt,
    })
    .from(products)
    .orderBy(desc(products.createdAt));

  return NextResponse.json(
    rows.map((r) => ({ ...r, brand: r.brand ?? '', itemType: r.itemType ?? '', createdAt: r.createdAt.toISOString() }))
  );
}
