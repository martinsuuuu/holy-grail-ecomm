'use client';

import { useState } from 'react';
import { Truck, X } from 'lucide-react';

// Asked for when an order is marked as shipped. The customer's "shipped" email is only
// sent once this link is entered, so it's required.
export default function TrackingLinkModal({
  orderRef,
  isSubmitting,
  error,
  onSubmit,
  onClose,
}: {
  orderRef: string;
  isSubmitting: boolean;
  error: string;
  onSubmit: (trackingUrl: string) => void;
  onClose: () => void;
}) {
  const [url, setUrl] = useState('');
  const [localError, setLocalError] = useState('');

  const submit = () => {
    const value = url.trim();
    if (!/^https?:\/\/\S+\.\S+/i.test(value)) {
      setLocalError('Paste the full tracking link, starting with https://');
      return;
    }
    setLocalError('');
    onSubmit(value);
  };

  return (
    <div className="fixed inset-0 bg-espresso/50 flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-white rounded-2xl shadow-warm w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between mb-4">
          <div>
            <h2 className="text-lg font-display font-semibold text-espresso flex items-center gap-2">
              <Truck className="h-5 w-5 text-primary-700" />
              Mark as Shipped
            </h2>
            <p className="text-xs text-stone-500 mt-0.5">Order #{orderRef}</p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-stone-100 rounded-xl text-stone-400">
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="label mb-1.5 block">Tracking link</label>
        <input
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="https://… (courier tracking page)"
          className="input-field"
          autoFocus
        />
        <p className="text-xs text-stone-500 mt-2">
          The customer is emailed this link so they can track the delivery. The email is sent only after you enter it.
        </p>
        {(localError || error) && <p className="text-xs text-red-600 mt-2">{localError || error}</p>}

        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="btn-secondary flex-1">Cancel</button>
          <button onClick={submit} disabled={isSubmitting} className="btn-primary flex-1 disabled:opacity-60">
            {isSubmitting ? 'Shipping…' : 'Ship & Email Customer'}
          </button>
        </div>
      </div>
    </div>
  );
}
