'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { Trash2, X } from 'lucide-react';

// Required by the App Store / Google Play: customers must be able to delete their account in-app.
export default function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    setError('');
    setIsDeleting(true);
    const res = await fetch('/api/account', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      await signOut({ callbackUrl: '/shop' });
      return;
    }
    setError(data.error || 'Could not delete your account');
    setIsDeleting(false);
  };

  return (
    <div className="mt-10 pt-6 border-t border-stone-200">
      <h2 className="text-sm font-semibold text-espresso">Delete account</h2>
      <p className="text-xs text-espresso/60 mt-1 max-w-lg">
        Permanently removes your personal details (name, email, phone, address, birthdate), wishlist and notifications,
        and closes your login. Order records are kept without your personal details. This can&apos;t be undone.
      </p>
      <button
        onClick={() => { setOpen(true); setError(''); setPassword(''); }}
        className="mt-3 inline-flex items-center gap-2 text-sm text-red-600 hover:text-red-700 border border-red-200 hover:bg-red-50 rounded-xl px-4 py-2 transition-colors"
      >
        <Trash2 className="h-4 w-4" /> Delete my account
      </button>

      {open && (
        <div className="fixed inset-0 bg-espresso/50 flex items-center justify-center z-50 p-4" onClick={() => !isDeleting && setOpen(false)}>
          <div className="bg-white rounded-2xl shadow-warm w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between mb-3">
              <h3 className="text-lg font-display font-semibold text-espresso">Delete your account?</h3>
              <button onClick={() => setOpen(false)} disabled={isDeleting} className="p-1.5 hover:bg-stone-100 rounded-xl text-stone-400">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-sm text-espresso/70 mb-4">Enter your password to confirm. You&apos;ll be signed out right away and won&apos;t be able to log in again.</p>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && password && handleDelete()}
              placeholder="Your password"
              className="input-field"
              autoFocus
            />
            {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
            <div className="flex gap-3 mt-5">
              <button onClick={() => setOpen(false)} disabled={isDeleting} className="btn-secondary flex-1">Keep my account</button>
              <button
                onClick={handleDelete}
                disabled={isDeleting || !password}
                className="flex-1 rounded-full bg-red-600 hover:bg-red-700 text-white text-sm font-medium py-2.5 disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete forever'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
