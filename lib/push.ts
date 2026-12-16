import crypto from 'node:crypto';
import http2 from 'node:http2';
import { db } from '@/lib/db';
import { deviceTokens } from '@/db/schema';
import { eq, inArray } from 'drizzle-orm';

// Push notifications to the iPhone app (straight to Apple's APNs with a token-based key) and the Android app (FCM).
// Everything here is a no-op until the APNS_* settings exist, so the rest of the app never depends on it.
//   APNS_KEY_P8     contents of the AuthKey_XXXX.p8 file (literal \n is fine)
//   APNS_KEY_ID     the key's 10-character ID
//   APNS_TEAM_ID    Apple developer team ID
//   APNS_BUNDLE_ID  the app's bundle ID (the APNs "topic")
//   APNS_ENV        'production' (TestFlight and App Store) or 'sandbox' (Xcode debug builds)
//
// Android uses Firebase Cloud Messaging (HTTP v1), also a no-op until configured:
//   FCM_SERVICE_ACCOUNT  the Firebase service-account JSON (Project settings → Service accounts → Generate key), as one line
const { APNS_KEY_P8, APNS_KEY_ID, APNS_TEAM_ID, APNS_BUNDLE_ID } = process.env;
export const apnsConfigured = Boolean(APNS_KEY_P8 && APNS_KEY_ID && APNS_TEAM_ID && APNS_BUNDLE_ID);

type ServiceAccount = { project_id: string; client_email: string; private_key: string };
function loadServiceAccount(): ServiceAccount | null {
  try {
    const sa = process.env.FCM_SERVICE_ACCOUNT ? JSON.parse(process.env.FCM_SERVICE_ACCOUNT) : null;
    return sa?.project_id && sa?.client_email && sa?.private_key ? sa : null;
  } catch { return null; }
}
const fcmAccount = loadServiceAccount();
export const fcmConfigured = Boolean(fcmAccount);
export const pushConfigured = apnsConfigured || fcmConfigured;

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

let cachedAccessToken: { value: string; expiresAt: number } | null = null;

async function fcmAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.expiresAt - 60 > now) return cachedAccessToken.value;
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.messaging',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = crypto.sign('sha256', Buffer.from(unsigned), sa.private_key).toString('base64url');
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${signature}` }),
  });
  if (!res.ok) throw new Error(`FCM auth failed: ${res.status}`);
  const json = await res.json();
  cachedAccessToken = { value: json.access_token, expiresAt: now + (json.expires_in ?? 3600) };
  return json.access_token;
}

async function sendToFcm(tokens: string[], title: string, body: string, data: Record<string, string>): Promise<ApnsResult[]> {
  const sa = fcmAccount!;
  const accessToken = await fcmAccessToken(sa);
  return Promise.all(tokens.map(async (token): Promise<ApnsResult> => {
    try {
      const res = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: { token, notification: { title, body }, data, android: { priority: 'HIGH' } } }),
      });
      if (res.ok) return { token, status: 200 };
      const err = await res.json().catch(() => null);
      // UNREGISTERED / INVALID_ARGUMENT on the token means the app was removed or the token rotated
      const code = err?.error?.details?.[0]?.errorCode ?? err?.error?.status;
      return { token, status: res.status === 404 || code === 'UNREGISTERED' ? 410 : res.status, reason: code };
    } catch {
      return { token, status: 0, reason: 'RequestError' };
    }
  }));
}

// Fire-and-forget: a failed push never affects the order or appointment that triggered it.
export async function sendPushToUser(userId: string, title: string, body: string, data: Record<string, string> = {}): Promise<void> {
  if (!pushConfigured) return;
  try {
    const rows = await db.select().from(deviceTokens).where(eq(deviceTokens.userId, userId));
    const iosTokens = apnsConfigured ? rows.filter((r) => r.platform === 'ios').map((r) => r.token) : [];
    const androidTokens = fcmConfigured ? rows.filter((r) => r.platform === 'android').map((r) => r.token) : [];
    if (iosTokens.length === 0 && androidTokens.length === 0) return;

    const results = [
      ...(iosTokens.length ? await sendToApns(iosTokens, { aps: { alert: { title, body }, sound: 'default' }, ...data }) : []),
      ...(androidTokens.length ? await sendToFcm(androidTokens, title, body, data) : []),
    ];

    // Drop tokens Apple says are dead (app deleted, token rotated)
    const dead = results.filter((r) => r.status === 410 || r.reason === 'BadDeviceToken' || r.reason === 'Unregistered').map((r) => r.token);
    if (dead.length > 0) await db.delete(deviceTokens).where(inArray(deviceTokens.token, dead));

    const failed = results.filter((r) => r.status !== 200 && !dead.includes(r.token));
    if (failed.length > 0) console.error('[push] rejected', failed.map((f) => `${f.status} ${f.reason}`).join(', '));
  } catch (e) {
    console.error('[push] send failed', e);
  }
}
