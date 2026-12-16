'use client';

import { useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Capacitor } from '@capacitor/core';

// Runs only inside the iPhone and Android apps. Asks permission once the customer is signed in, sends the device
// token to the server, and opens the right order when a notification is tapped.
export default function PushRegistration() {
  const { data: session } = useSession();
  const userId = session?.user?.id;

  useEffect(() => {
    const platform = Capacitor.getPlatform();
    if (!userId || !Capacitor.isNativePlatform() || (platform !== 'ios' && platform !== 'android')) return;

    let cleanup: (() => void) | undefined;
    (async () => {
      const { PushNotifications } = await import('@capacitor/push-notifications');

      const registration = await PushNotifications.addListener('registration', (t) => {
        fetch('/api/push/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: t.value, platform }),
        }).catch(() => {});
      });
      const tapped = await PushNotifications.addListener('pushNotificationActionPerformed', (action) => {
        const orderId = action.notification.data?.orderId;
        window.location.href = orderId ? `/account/orders/${orderId}#order-status` : '/account';
      });
      cleanup = () => { registration.remove(); tapped.remove(); };

      let perm = await PushNotifications.checkPermissions();
      if (perm.receive === 'prompt') perm = await PushNotifications.requestPermissions();
      if (perm.receive === 'granted') await PushNotifications.register();
    })().catch(() => {});

    return () => cleanup?.();
  }, [userId]);

  return null;
}
