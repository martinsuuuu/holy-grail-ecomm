import crypto from 'node:crypto';
import http2 from 'node:http2';
import { db } from '@/lib/db';
import { deviceTokens } from '@/db/schema';
import { eq, inArray } from 'drizzle-orm';

// Push notifications to the iPhone app, sent straight to Apple's APNs with a token-based key.
// Everything here is a no-op until the APNS_* settings exist, so the rest of the app never depends on it.
//   APNS_KEY_P8     contents of the AuthKey_XXXX.p8 file (literal \n is fine)
//   APNS_KEY_ID     the key's 10-character ID
//   APNS_TEAM_ID    Apple developer team ID
//   APNS_BUNDLE_ID  the app's bundle ID (the APNs "topic")
//   APNS_ENV        'production' (TestFlight and App Store) or 'sandbox' (Xcode debug builds)
const { APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID } = process.env;
export const pushConfigured = Boolean(APNS_KEY_P8 && APNS_KEY_ID && APNS_TEAM_ID && APNS_BUNDLE_ID);

let cachedJwt: { value: string; issuedAt: number } | null = null;

function providerToken(): string {
  const now = Math.floor(Date.now() / 1000);
  // Apple wants a fresh token between every 20 and 60 minutes
  if (cachedJwt && now - cachedJwt.issuedAt < 40 * 60) return cachedJwt.value;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'ES256', kid: APNS_KEY_ID })}.${b64({ iss: APNS_TEAM_ID, iat: now })}`;
  const signature = crypto.sign('sha256', Buffer.from(unsigned), {
    key: APNS_KEY_P8!.replace(/\\n/g, '\n'),
    dsaEncoding: 'ieee-p1363',
  });
  const value = `${unsigned}.${signature.toString('base64url')}`;
  cachedJwt = { value, issuedAt: now };
  return value;
}

type ApnsResult = { token: string; status: number; reason?: string };

function sendToApns(tokens: string[], payload: object): Promise<ApnsResult[]> {
  const host = process.env.APNS_ENV === 'sandbox' ? 'https://api.sandbox.push.apple.com' : 'https://api.push.apple.com';
  const client = http2.connect(host);
  const jwt = providerToken();
  const body = JSON.stringify(payload);

  const sendOne = (token: string) =>
    new Promise<ApnsResult>((resolve) => {
      const req = client.request({
        ':method': 'POST',
        ':path': `/3/device/${token}`,
        authorization: `bearer ${jwt}`,
        'apns-topic': APNS_BUNDLE_ID!,
        'apns-push-type': 'alert',
        'apns-priority': '10',
        'content-type': 'application/json',
      });
      let status = 0;
      let data = '';
      req.setEncoding('utf8');
      req.on('response', (h) => { status = Number(h[':status']); });
      req.on('data', (c) => { data += c; });
      req.on('end', () => {
        let reason: string | undefined;
        try { reason = data ? JSON.parse(data).reason : undefined; } catch { /* ignore */ }
        resolve({ token, status, reason });
      });
      req.on('error', () => resolve({ token, status: 0, reason: 'RequestError' }));
      req.end(body);
    });

  return new Promise((resolve) => {
    client.on('error', () => resolve(tokens.map((token) => ({ token, status: 0, reason: 'ConnectionError' }))));
    Promise.all(tokens.map(sendOne)).then((results) => { client.close(); resolve(results); });
  });
}

// Fire-and-forget: a failed push never affects the order or appointment that triggered it.
export async function sendPushToUser(userId: string, title: string, body: string, data: Record<string, string> = {}): Promise<void> {
  if (!pushConfigured) return;
  try {
    const rows = await db.select().from(deviceTokens).where(eq(deviceTokens.userId, userId));
    const iosTokens = rows.filter((r) => r.platform === 'ios').map((r) => r.token);
    if (iosTokens.length === 0) return;

    const results = await sendToApns(iosTokens, { aps: { alert: { title, body }, sound: 'default' }, ...data });

    // Drop tokens Apple says are dead (app deleted, token rotated)
    const dead = results.filter((r) => r.status === 410 || r.reason === 'BadDeviceToken' || r.reason === 'Unregistered').map((r) => r.token);
    if (dead.length > 0) await db.delete(deviceTokens).where(inArray(deviceTokens.token, dead));

    const failed = results.filter((r) => r.status !== 200 && !dead.includes(r.token));
    if (failed.length > 0) console.error('[push] APNs rejected', failed.map((f) => `${f.status} ${f.reason}`).join(', '));
  } catch (e) {
    console.error('[push] send failed', e);
  }
}
