import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { users, orders, appointments, notifications, wishlistItems, emailTokens, deviceTokens } from '@/db/schema';
import { eq, and, notInArray, inArray } from 'drizzle-orm';
import bcrypt from 'bcryptjs';
import { createId } from '@paralleldrive/cuid2';

// Customer-initiated account deletion (required by the App Store and Google Play).
// Orders must stay for the shop's own records, so the account is anonymised rather than
// removed: every personal detail goes and the login is permanently disabled.
export async function DELETE(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== 'CUSTOMER') {
    return NextResponse.json({ error: 'Only customer accounts can be deleted here' }, { status: 401 });
  }

  const { password } = await request.json().catch(() => ({ password: '' }));
  if (!password || typeof password !== 'string') {
    return NextResponse.json({ error: 'Enter your password to confirm' }, { status: 400 });
  }

  const [user] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return NextResponse.json({ error: 'That password is not correct' }, { status: 400 });
  }

  const inProgress = await db.select({ id: orders.id }).from(orders)
    .where(and(eq(orders.userId, user.id), notInArray(orders.status, ['DELIVERED', 'CANCELLED'])))
    .limit(1);
  if (inProgress.length > 0) {
    return NextResponse.json({
      error: 'You still have an order in progress. Please wait until it is delivered or cancelled, or contact us, before deleting your account.',
    }, { status: 400 });
  }

  const deletedEmail = `deleted-${user.id}@holygrail.local`;

  await db.transaction(async (tx) => {
    await tx.delete(wishlistItems).where(eq(wishlistItems.userId, user.id));
    await tx.delete(notifications).where(eq(notifications.userId, user.id));
    await tx.delete(emailTokens).where(eq(emailTokens.userId, user.id));
    await tx.delete(deviceTokens).where(eq(deviceTokens.userId, user.id));

    // Open appointments are cancelled; every appointment loses its personal details
    await tx.update(appointments)
      .set({ status: 'CANCELLED' })
      .where(and(eq(appointments.userId, user.id), inArray(appointments.status, ['PENDING', 'CONFIRMED'])));
    await tx.update(appointments)
      .set({ userId: null, name: 'Deleted customer', email: deletedEmail, phone: null, notes: null })
      .where(eq(appointments.userId, user.id));

    // Past orders keep their line items but not the delivery address
    await tx.update(orders).set({ deliveryAddress: null, depositProof: null }).where(eq(orders.userId, user.id));

    await tx.update(users).set({
      name: 'Deleted customer',
      email: deletedEmail,
      password: await bcrypt.hash(createId() + createId(), 10),
      phone: null,
      address: null,
      birthDate: null,
      customerId: null,
      emailVerified: null,
      banned: true,
    }).where(eq(users.id, user.id));
  });

  return NextResponse.json({ success: true });
}
