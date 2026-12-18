'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import Navbar from '@/components/Navbar';
import CartItem from '@/components/CartItem';
import { useCartStore } from '@/lib/cartStore';
import { formatCurrency } from '@/lib/utils';
import { ShoppingCart, ArrowLeft, Truck, AlertCircle, CreditCard, Smartphone, Building2, QrCode, X, ZoomIn, ExternalLink, MapPin, Tag, CheckCircle } from 'lucide-react';
import { DELIVERY_METHODS, DeliveryMethod, deliveryLabel } from '@/lib/delivery';
import Link from 'next/link';

interface PaymentMethod {
  id: string;
  type: string;
  name: string;
  qrCode: string | null;
}

export default function CartPage() {
  const router = useRouter();
  const { data: session } = useSession();
  const { items, clearCart, getTotalPrice } = useCartStore();
  const [showShippingNotice, setShowShippingNotice] = useState(false);
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('DHL');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [paymentMethodsLoaded, setPaymentMethodsLoaded] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [lightboxQr, setLightboxQr] = useState<{ src: string; name: string } | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountAmount: number } | null>(null);
  const [promoError, setPromoError] = useState('');
  const [promoLoading, setPromoLoading] = useState(false);

  useEffect(() => {
    fetch('/api/payment-methods')
      .then((r) => r.json())
      .then((data: PaymentMethod[]) => {
        setPaymentMethods(data);
        if (data.length > 0) setSelectedPaymentId(data[0].id);
      })
      .catch(() => {})
      .finally(() => setPaymentMethodsLoaded(true));
  }, []);

  const gcashMethods = paymentMethods.filter((m) => m.type === 'GCASH');
  const bankMethods = paymentMethods.filter((m) => m.type === 'BANK_TRANSFER');
  const bdoMethods = paymentMethods.filter((m) => m.type === 'BDO_CHECKOUT');
  const selectedPayment = paymentMethods.find((m) => m.id === selectedPaymentId);

  const subtotal = getTotalPrice();
  const discount = appliedPromo?.discountAmount ?? 0;
  const total = Math.max(subtotal - discount, 0);

  const handleApplyPromo = async () => {
    setPromoError('');
    if (!promoInput.trim()) return;
    setPromoLoading(true);
    try {
      const res = await fetch('/api/promo-codes/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: promoInput.trim(), subtotal }),
      });
      const data = await res.json();
      if (!res.ok || !data.valid) {
        setPromoError(data.error || 'Invalid promo code');
        setAppliedPromo(null);
        return;
      }
      setAppliedPromo({ code: data.code, discountAmount: data.discountAmount });
    } catch {
      setPromoError('Could not validate promo code');
    } finally {
      setPromoLoading(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput('');
    setPromoError('');
  };

  // The message sits in the order summary, which can be well off-screen (especially on a phone), so
  // a failed order looked like nothing happened. Bring it into view whenever one appears.
  const [errorTick, setErrorTick] = useState(0);
  useEffect(() => {
    if (error) document.getElementById('order-error')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [error, errorTick]);

  // Check the form first, so a missing payment method is reported before the shipping notice
  // pops up (the notice then only ever precedes an order that can actually be placed).
  const requestPlaceOrder = () => {
    if (session && session.user.role !== 'CUSTOMER') {
      setError('You are logged in as ' + session.user.role.toLowerCase() + '. Only customer accounts can place orders: log in with a customer account, or use Sales Order in the admin panel.');
      setErrorTick((t) => t + 1);
      return;
    }
    if (items.length === 0) { setError('Your cart is empty'); setErrorTick((t) => t + 1); return; }
    if (!selectedPaymentId) { setError('Please select a payment method below before placing your order.'); setErrorTick((t) => t + 1); return; }
    setError('');
    setShowShippingNotice(true);
  };

  const fail = (msg: string) => { setError(msg); setErrorTick((t) => t + 1); };

  const handlePlaceOrder = async () => {
    if (!session) {
      router.push('/login');
      return;
    }

    if (items.length === 0) {
      fail('Your cart is empty');
      return;
    }

    if (!selectedPaymentId) {
      fail('Please select a payment method below before placing your order.');
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: items.map((item) => ({
            productId: item.id,
            quantity: item.quantity,
          })),
          deliveryMethod,
          paymentMethodId: selectedPaymentId,
          deliveryAddress: null,
          promoCode: appliedPromo?.code || null,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        fail(data.error || 'Failed to place order');
        return;
      }

      clearCart();
      router.push(`/account/orders/${data.id}`);
    } catch (err) {
      fail('Something went wrong placing your order. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream">
      <Navbar />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center gap-3 mb-8">
          <Link href="/shop" className="text-espresso/50 hover:text-primary-700">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-2xl font-display font-semibold text-espresso flex items-center gap-2">
            <ShoppingCart className="h-6 w-6 text-primary-700" />
            Shopping Cart
          </h1>
          {items.length > 0 && (
            <span className="bg-primary-100 text-primary-800 text-sm font-medium px-2.5 py-0.5 rounded-full">
              {items.length} item{items.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-soft border border-stone-200/70 p-16 text-center">
            <ShoppingCart className="h-16 w-16 text-stone-200 mx-auto mb-4" />
            <h2 className="text-xl font-display font-semibold text-espresso/80 mb-2">Your cart is empty</h2>
            <p className="text-espresso/50 mb-6">Add some products to get started</p>
            <Link href="/shop" className="btn-primary">
              Browse Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Cart items */}
            <div className="lg:col-span-2">
              <div className="bg-white rounded-2xl shadow-soft border border-stone-200/70 p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="font-display font-semibold text-espresso">Items in Cart</h2>
                  <button
                    onClick={clearCart}
                    className="text-sm text-red-600 hover:text-red-800"
                  >
                    Clear all
                  </button>
                </div>
                {items.map((item) => (
                  <CartItem key={item.id} {...item} />
                ))}
              </div>

              {/* Delivery method */}
              <div className="bg-white rounded-2xl shadow-soft border border-stone-200/70 p-6 mt-4">
                <h2 className="font-display font-semibold text-espresso mb-4 flex items-center gap-2">
                  <Truck className="h-5 w-5 text-primary-700" />
                  Delivery Method
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {DELIVERY_METHODS.map((method) => (
                    <label
                      key={method.value}
                      className={`flex items-center gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                        deliveryMethod === method.value
                          ? 'border-primary-500 bg-primary-50'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <input
                        type="radio"
                        name="delivery"
                        value={method.value}
                        checked={deliveryMethod === method.value}
                        onChange={() => setDeliveryMethod(method.value)}
                        className="text-primary-600"
                      />
                      <div>
                        <p className="font-medium text-sm text-espresso">{method.label}</p>
                        <p className="text-xs text-espresso/50">{method.desc}</p>
                      </div>
                    </label>
                  ))}
                </div>

                <p className="mt-4 text-xs text-espresso/60 flex items-start gap-1.5">
                  <Truck className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                  Shipping fees are not included in the item price. Our concierge will contact you for further arrangements.
                </p>
              </div>

              {/* Payment method */}
              <div id="payment" className="bg-white rounded-2xl shadow-soft border border-stone-200/70 p-6 mt-4 scroll-mt-24">
                <h2 className="font-display font-semibold text-espresso mb-4 flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-primary-700" />
                  Payment Method
                </h2>

                {!paymentMethodsLoaded ? (
                  <div className="space-y-2 animate-pulse">
                    <div className="h-12 bg-stone-100 rounded-xl" />
                    <div className="h-12 bg-stone-100 rounded-xl" />
                  </div>
                ) : paymentMethods.length === 0 ? (
                  <p className="text-sm text-stone-400">No payment methods available. Please contact the store.</p>
                ) : (
                  <div className="space-y-4">
                    {/* GCash options */}
                    {gcashMethods.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-espresso/50 uppercase tracking-wider mb-2 flex items-center gap-1">
                          <Smartphone className="h-3 w-3" /> E-Wallet
                        </p>
                        <div className="space-y-2">
                          {gcashMethods.map((m) => (
                            <label
                              key={m.id}
                              className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                                selectedPaymentId === m.id ? 'border-sky-500 bg-sky-50' : 'border-stone-200 hover:border-stone-300'
                              }`}
                            >
                              <input
                                type="radio"
                                name="payment"
                                value={m.id}
                                checked={selectedPaymentId === m.id}
                                onChange={() => setSelectedPaymentId(m.id)}
                                className="text-sky-600"
                              />
                              <Smartphone className="h-4 w-4 text-sky-500 flex-shrink-0" />
                              <span className="font-medium text-sm text-espresso">{m.name}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Bank Transfer options */}
                    {bankMethods.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-espresso/50 uppercase tracking-wider mb-2 flex items-center gap-1">
                          <Building2 className="h-3 w-3" /> Bank Transfer
                        </p>
                        <div className="space-y-2">
                          {bankMethods.map((m) => (
                            <label
                              key={m.id}
                              className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                                selectedPaymentId === m.id ? 'border-primary-500 bg-primary-50' : 'border-stone-200 hover:border-stone-300'
                              }`}
                            >
                              <input
                                type="radio"
                                name="payment"
                                value={m.id}
                                checked={selectedPaymentId === m.id}
                                onChange={() => setSelectedPaymentId(m.id)}
                                className="text-primary-600"
                              />
                              <Building2 className="h-4 w-4 text-primary-600 flex-shrink-0" />
                              <span className="font-medium text-sm text-espresso">{m.name}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* BDO Checkout options — the payment link is added per order after it's placed */}
                    {bdoMethods.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-espresso/50 uppercase tracking-wider mb-2 flex items-center gap-1">
                          <CreditCard className="h-3 w-3" /> BDO Checkout
                        </p>
                        <div className="space-y-2">
                          {bdoMethods.map((m) => (
                            <label
                              key={m.id}
                              className={`flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                                selectedPaymentId === m.id ? 'border-violet-500 bg-violet-50' : 'border-stone-200 hover:border-stone-300'
                              }`}
                            >
                              <input
                                type="radio"
                                name="payment"
                                value={m.id}
                                checked={selectedPaymentId === m.id}
                                onChange={() => setSelectedPaymentId(m.id)}
                                className="text-violet-600"
                              />
                              <CreditCard className="h-4 w-4 text-violet-600 flex-shrink-0" />
                              <span className="font-medium text-sm text-espresso">{m.name}</span>
                            </label>
                          ))}
                        </div>
                        {selectedPayment?.type === 'BDO_CHECKOUT' && (
                          <p className="mt-2 text-xs text-violet-800 bg-violet-50 border border-violet-200 rounded-xl px-3 py-2">
                            After you place your order, our team prepares a BDO payment link for it. You&apos;ll be notified as soon as it&apos;s ready — your items stay reserved while you wait.
                          </p>
                        )}
                      </div>
                    )}

                    {/* QR Code display */}
                    {selectedPayment?.qrCode && (
                      <div className="mt-3 p-4 bg-stone-50 rounded-xl border border-stone-200">
                        <p className="text-xs font-medium text-espresso/60 mb-3 flex items-center gap-1">
                          <QrCode className="h-3 w-3" />
                          Scan to pay via {selectedPayment.name}
                        </p>
                        <div
                          className="relative w-40 h-40 mx-auto cursor-zoom-in group"
                          onClick={() => setLightboxQr({ src: selectedPayment.qrCode!, name: selectedPayment.name })}
                        >
                          <img
                            src={selectedPayment.qrCode}
                            alt={`${selectedPayment.name} QR Code`}
                            className="w-full h-full object-contain border border-stone-200 rounded-lg bg-white p-1"
                          />
                          <div className="absolute inset-0 flex items-center justify-center bg-espresso/0 group-hover:bg-espresso/20 rounded-lg transition-colors">
                            <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                          </div>
                        </div>
                        <p className="text-xs text-stone-400 text-center mt-2">
                          Tap image to enlarge · Send exact amount · Upload proof after placing order
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Order summary */}
            <div className="lg:col-span-1">
              <div className="bg-white rounded-2xl shadow-soft border border-stone-200/70 p-6 sticky top-20">
                <h2 className="font-display font-semibold text-espresso mb-4">Order Summary</h2>
                <div className="space-y-2 text-sm">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between text-espresso/70">
                      <span className="truncate mr-2">{item.name} x{item.quantity}</span>
                      <span className="flex-shrink-0">{formatCurrency(item.price * item.quantity)}</span>
                    </div>
                  ))}
                </div>
                {/* Promo code */}
                <div className="border-t border-stone-100 mt-4 pt-4">
                  {appliedPromo ? (
                    <div className="flex items-center justify-between p-2.5 bg-emerald-50 rounded-xl text-sm">
                      <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                        <CheckCircle className="h-4 w-4" />
                        {appliedPromo.code} applied
                      </span>
                      <button onClick={handleRemovePromo} className="text-emerald-700 hover:text-emerald-900">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-stone-400" />
                        <input
                          type="text"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                          onKeyDown={(e) => e.key === 'Enter' && handleApplyPromo()}
                          placeholder="Promo code"
                          className="w-full pl-8 pr-3 py-2 text-sm border border-stone-300 rounded-full focus:outline-none focus:ring-2 focus:ring-primary-400"
                        />
                      </div>
                      <button
                        onClick={handleApplyPromo}
                        disabled={promoLoading || !promoInput.trim()}
                        className="px-4 py-2 rounded-full border border-stone-300 text-sm font-medium text-espresso hover:bg-stone-50 disabled:opacity-50"
                      >
                        {promoLoading ? '...' : 'Apply'}
                      </button>
                    </div>
                  )}
                  {promoError && <p className="text-red-600 text-xs mt-1.5">{promoError}</p>}
                </div>

                <div className="border-t border-stone-100 mt-4 pt-4 space-y-1.5">
                  <div className="flex justify-between text-sm text-espresso/70">
                    <span>Subtotal</span>
                    <span>{formatCurrency(subtotal)}</span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-sm text-emerald-700">
                      <span>Discount</span>
                      <span>-{formatCurrency(discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-espresso pt-1.5">
                    <span>Total</span>
                    <span className="text-primary-700 text-lg">{formatCurrency(total)}</span>
                  </div>
                </div>

                {error && (
                  <div id="order-error" role="alert" className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-xl mt-4 text-sm">
                    <AlertCircle className="h-4 w-4 flex-shrink-0" />
                    {error}
                  </div>
                )}

                <div className="mt-4 p-3 bg-amber-50 rounded-xl text-xs text-amber-700">
                  <p className="font-medium mb-1">Deposit Required</p>
                  <p>After placing your order, you have 24 hours to submit deposit proof. Otherwise, your order will be automatically cancelled.</p>
                </div>

                {!session ? (
                  <Link href="/login" className="block w-full btn-primary text-center mt-4 py-3">
                    Login to Place Order
                  </Link>
                ) : (
                  <button
                    onClick={requestPlaceOrder}
                    disabled={isLoading}
                    className="w-full btn-primary mt-4 py-3 text-base font-semibold"
                  >
                    {isLoading ? 'Placing Order...' : 'Place Order'}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Shipping fee reminder, shown before the order is actually placed */}
      {showShippingNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/80">
          <div className="bg-white rounded-2xl shadow-warm p-6 max-w-sm w-full">
            <p className="font-display font-semibold text-espresso flex items-center gap-2 mb-3">
              <Truck className="h-5 w-5 text-primary-700" />
              Shipping fee notice
            </p>
            <p className="text-sm text-espresso/70 leading-relaxed">
              Shipping fees are not included in the item price. Our concierge will contact you for further arrangements.
            </p>
            <div className="flex gap-2 mt-5">
              <button
                onClick={() => setShowShippingNotice(false)}
                className="flex-1 py-2.5 rounded-xl border border-stone-200 text-sm font-medium text-espresso"
              >
                Go back
              </button>
              <button
                onClick={() => { setShowShippingNotice(false); handlePlaceOrder(); }}
                className="flex-1 btn-primary py-2.5 text-sm font-semibold"
              >
                I understand, place order
              </button>
            </div>
          </div>
        </div>
      )}

      {/* QR Lightbox */}
      {lightboxQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-espresso/80"
          onClick={() => setLightboxQr(null)}
        >
          <div
            className="relative bg-white rounded-2xl shadow-warm p-5 max-w-sm w-full"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <p className="font-semibold text-espresso flex items-center gap-2">
                <QrCode className="h-4 w-4 text-primary-700" />
                {lightboxQr.name}
              </p>
              <button
                onClick={() => setLightboxQr(null)}
                className="p-1.5 hover:bg-stone-100 rounded-lg text-stone-400 hover:text-espresso transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={lightboxQr.src}
              alt={`${lightboxQr.name} QR Code`}
              className="w-full object-contain rounded-lg border border-stone-100"
            />
            <p className="text-xs text-stone-400 text-center mt-3">Scan with your phone camera or payment app</p>
          </div>
        </div>
      )}
    </div>
  );
}
