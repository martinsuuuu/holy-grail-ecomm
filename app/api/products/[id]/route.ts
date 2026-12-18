import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { products, productImages } from '@/db/schema';
import { eq, asc } from 'drizzle-orm';
import { toMediaUrl } from '@/lib/media';
import { isBackOffice } from '@/lib/roles';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const productArr = await db.select().from(products).where(eq(products.id, params.id)).limit(1);
  const product = productArr[0];

  if (!product) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }

  // Gallery images are only fetched here (the single-product endpoint), not
  // on the product list, so the list payload loaded on every /shop visit
  // stays light.
  const images = await db
    .select({ id: productImages.id, url: productImages.url, sortOrder: productImages.sortOrder })
    .from(productImages)
    .where(eq(productImages.productId, params.id))
    .orderBy(asc(productImages.sortOrder));

  // costPrice is internal margin data — only ever returned to an admin session.
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user.role === 'ADMIN';
  if (!isAdmin) {
    const { costPrice, ...rest } = product;
    return NextResponse.json({ ...rest, imageUrl: toMediaUrl(rest.imageUrl), images: images.map((i) => ({ ...i, url: toMediaUrl(i.url) })) });
  }

  return NextResponse.json({ ...product, imageUrl: toMediaUrl(product.imageUrl), images: images.map((i) => ({ ...i, url: toMediaUrl(i.url) })) });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);

  if (!session || !isBackOffice(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const {
    name, description, price, srp, stock, category, itemType, imageUrl, type, etaStart, etaEnd,
    model, subcategory, color, dimension, size, hardware, stamp, authenticated, costPrice, inclusions, condition,
    images,
  } = body;

  if (srp !== undefined && srp !== null && srp !== '' && parseFloat(srp) > 0 && parseFloat(srp) <= parseFloat(price)) {
    return NextResponse.json({ error: 'The discounted price must be lower than the SRP. Leave SRP empty for no discount.' }, { status: 400 });
  }

  const updatedArr = await db.update(products).set({
    name,
    description,
    price: parseFloat(price),
    srp: srp !== undefined && srp !== null && srp !== '' && parseFloat(srp) > 0 ? parseFloat(srp) : null,
    stock: parseInt(stock),
    category,
    itemType: itemType || null,
    // No main image chosen but gallery photos exist: use the first one as the preview
    imageUrl: toMediaUrl(imageUrl || (Array.isArray(images) && images.length > 0 ? images[0] : imageUrl)),
    type: type === 'PASABUY' ? 'PASABUY' : 'ONHAND',
    etaStart: etaStart ? new Date(etaStart) : null,
    etaEnd: etaEnd ? new Date(etaEnd) : null,
    model: model || null,
    subcategory: subcategory || null,
    color: color || null,
    dimension: dimension || null,
    size: size || null,
    hardware: hardware || null,
    stamp: stamp || null,
    authenticated: Boolean(authenticated),
    ...(session.user.role === 'ADMIN' ? { costPrice: costPrice !== undefined && costPrice !== '' ? parseFloat(costPrice) : null } : {}),
    inclusions: inclusions || null,
    condition: condition || null,
  }).where(eq(products.id, params.id)).returning();
  const product = updatedArr[0];

  // Gallery images: replace the full set with whatever the admin form sent,
  // in order.
  if (Array.isArray(images)) {
    await db.delete(productImages).where(eq(productImages.productId, params.id));
    if (images.length > 0) {
      await db.insert(productImages).values(
        images.map((url: string, i: number) => ({ productId: params.id, url: toMediaUrl(url), sortOrder: i }))
      );
    }
  }

  return NextResponse.json(product);
}

// Quick price edit from the product page: only the selling price and SRP.
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session || !isBackOffice(session.user.role)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { price, srp } = await request.json();
  const sellingPrice = parseFloat(price);
  if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
    return NextResponse.json({ error: 'Enter a valid selling price' }, { status: 400 });
  }
  const srpValue = srp !== undefined && srp !== null && srp !== '' ? parseFloat(srp) : null;
  if (srpValue !== null && (!Number.isFinite(srpValue) || srpValue < 0)) {
    return NextResponse.json({ error: 'Enter a valid SRP' }, { status: 400 });
  }

  if (srpValue !== null && srpValue > 0 && srpValue <= sellingPrice) {
    return NextResponse.json({ error: 'The discounted price must be lower than the SRP. Leave SRP empty for no discount.' }, { status: 400 });
  }

  const updated = await db.update(products)
    .set({ price: sellingPrice, srp: srpValue && srpValue > 0 ? srpValue : null })
    .where(eq(products.id, params.id))
    .returning();
  if (updated.length === 0) {
    return NextResponse.json({ error: 'Product not found' }, { status: 404 });
  }
  return NextResponse.json(updated[0]);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);

  if (!session || session.user.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await db.delete(productImages).where(eq(productImages.productId, params.id));
  await db.delete(products).where(eq(products.id, params.id));

  return NextResponse.json({ success: true });
}
