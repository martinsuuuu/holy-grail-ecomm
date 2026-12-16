import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db } from '@/lib/db';
import { deviceTokens } from '@/db/schema';

// The iPhone and Android apps call this after the customer allows notifications. A token belongs to
// whoever signed in last on that phone.
export async function POST(request: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { token, platform } = await request.json();
  if (typeof token !== 'string' || !/^[A-Za-z0-9:_\-]{32,400}$/.test(token) || (platform !== 'ios' && platform !== 'android')) {
    return NextResponse.json({ error: 'Invalid device token' }, { status: 400 });
  }

  await db.insert(deviceTokens)
    .values({ userId: session.user.id, token, platform })
    .onConflictDoUpdate({ target: deviceTokens.token, set: { userId: session.user.id, platform } });

  return NextResponse.json({ success: true });
}
