'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { generateEventId } from '@merch/telemetry-sdk';
import { CATALOG_PRODUCTS } from '@/lib/catalog';
import { useStorefront } from '@/context/StorefrontContext';

interface OrderReceipt {
  orderId: string;
  purchaseEventId: string;
  dedupStatus: string;
  revenue: number;
}

export default function CheckoutPage() {
  const {
    telemetry,
    snapshot,
    brandId,
    cart,
    cartTotal,
    itemCount,
    addToCart,
    removeFromCart,
    clearCart,
    toLineItems,
  } = useStorefront();

  const [email, setEmail] = useState('fan@creator-merch.example');
  const [paymentMethod, setPaymentMethod] = useState<'card' | 'paypal' | 'apple_pay'>('card');
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<OrderReceipt | null>(null);
  const checkoutTrackedRef = useRef(false);

  useEffect(() => {
    if (cart.length > 0 && !checkoutTrackedRef.current) {
      checkoutTrackedRef.current = true;
      telemetry.track('CheckoutStarted', {
        cartValue: cartTotal,
        currency: 'USD',
        itemCount,
        items: toLineItems(),
      });
    }
  }, [cart.length, cartTotal, itemCount, telemetry, toLineItems]);

  const handleCompleteOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || submitting) return;

    setSubmitting(true);
    try {
      const orderId = `ord_${Date.now()}`;
      const purchaseEventId = generateEventId(`${orderId}_purchase`);
      const items = toLineItems();
      const shipping = 5.0;
      const tax = Number((cartTotal * 0.08).toFixed(2));
      const revenue = Number((cartTotal + shipping + tax).toFixed(2));

      // 1. Bind ID+ userId & SHA-256 normalized email prior to Purchase.
      const userId = `usr_${email.split('@')[0]?.replace(/[^a-zA-Z0-9_]/g, '_') || 'buyer'}`;
      await telemetry.identify(userId, { checkoutChannel: brandId }, email);

      // 2. Emit browser PurchaseCompleted with deterministic event_id & flush immediately.
      telemetry.track(
        'PurchaseCompleted',
        {
          orderId,
          revenue,
          tax,
          shipping,
          currency: 'USD',
          items,
          paymentMethod,
        },
        { eventId: purchaseEventId },
      );

      await telemetry.flush();

      // 3. Call server checkout API which fires Server CAPI webhook with exact same event_id.
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId,
          purchaseEventId,
          brandId,
          revenue,
          currency: 'USD',
          email,
          fbc: snapshot.clickIds.fbc,
          fbp: snapshot.clickIds.fbp,
          consentMarketingGranted:
            snapshot.consent.marketing && !snapshot.consent.gpcApplied,
        }),
      });

      const data = (await res.json()) as {
        orderId: string;
        purchaseEventId: string;
        dedupStatus: string;
      };

      setReceipt({
        orderId: data.orderId,
        purchaseEventId: data.purchaseEventId,
        dedupStatus: data.dedupStatus,
        revenue,
      });
      clearCart();
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <div className="panel-card" data-testid="order-confirmation" style={{ maxWidth: 680 }}>
        <h1 style={{ marginTop: 0 }}>Order Confirmed</h1>
        <p className="muted-text">
          Both the Browser SDK and Server Checkout Webhook dispatched{' '}
          <code>PurchaseCompleted</code> sharing the same deterministic deduplication key.
        </p>

        <div className="kv-list" style={{ margin: '1rem 0' }}>
          <div className="kv-row">
            <span>Order ID:</span>
            <code data-testid="receipt-order-id">{receipt.orderId}</code>
          </div>
          <div className="kv-row">
            <span>Deterministic event_id:</span>
            <code data-testid="receipt-event-id">{receipt.purchaseEventId}</code>
          </div>
          <div className="kv-row">
            <span>Server CAPI Dedup Status:</span>
            <span
              data-testid="receipt-dedup-status"
              className={`dedup-badge dedup-${receipt.dedupStatus}`}
            >
              {receipt.dedupStatus}
            </span>
          </div>
          <div className="kv-row">
            <span>Total Charged:</span>
            <strong>${receipt.revenue.toFixed(2)} USD</strong>
          </div>
        </div>

        <p className="muted-text">
          Open the <strong>Server CAPI Dedup</strong> tab in the Telemetry Inspector below to inspect both payloads side-by-side.
        </p>

        <Link href="/" className="btn btn-primary">
          Continue Browsing
        </Link>
      </div>
    );
  }

  return (
    <div className="checkout-layout">
      <section className="panel-card">
        <h1 style={{ marginTop: 0 }}>Cart ({itemCount} items)</h1>
        {cart.length === 0 ? (
          <div>
            <p className="muted-text">Your cart is currently empty.</p>
            <div className="btn-group">
              <button
                type="button"
                data-testid="add-sample-item-btn"
                className="btn btn-secondary"
                onClick={() => {
                  const sample = CATALOG_PRODUCTS[0];
                  if (sample) addToCart(sample, 'quick_add');
                }}
              >
                + Add Space Cat Hoodie ($48)
              </button>
              <Link href="/" className="btn btn-ghost">
                Browse Catalog
              </Link>
            </div>
          </div>
        ) : (
          <div>
            {cart.map((item) => (
              <div key={item.product.id} className="cart-row">
                <div>
                  <strong>{item.product.title}</strong>
                  <div className="muted-text">
                    {item.product.sku} · Qty {item.quantity} × ${item.product.price.toFixed(2)}
                  </div>
                </div>
                <div className="btn-group">
                  <strong>${(item.product.price * item.quantity).toFixed(2)}</strong>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    onClick={() => removeFromCart(item.product.id)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            <div className="cart-row" style={{ borderBottom: 'none' }}>
              <span>Subtotal</span>
              <strong>${cartTotal.toFixed(2)} USD</strong>
            </div>
          </div>
        )}
      </section>

      <section className="panel-card">
        <h2 style={{ marginTop: 0 }}>Express Checkout &amp; CAPI Dedup</h2>
        <form onSubmit={handleCompleteOrder}>
          <div className="form-group">
            <label htmlFor="checkout-email">Email (SHA-256 hashed for ID+ / CAPI)</label>
            <input
              id="checkout-email"
              data-testid="checkout-email"
              type="email"
              required
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label htmlFor="payment-method">Payment Method</label>
            <select
              id="payment-method"
              className="input-field"
              value={paymentMethod}
              onChange={(e) =>
                setPaymentMethod(e.target.value as 'card' | 'paypal' | 'apple_pay')
              }
            >
              <option value="card">Credit / Debit Card</option>
              <option value="paypal">PayPal</option>
              <option value="apple_pay">Apple Pay</option>
            </select>
          </div>

          <button
            type="submit"
            data-testid="complete-order-btn"
            className="btn btn-primary"
            disabled={cart.length === 0 || submitting}
            style={{ width: '100%' }}
          >
            {submitting ? 'Processing & Deduplicating...' : 'Complete Order (Fire Client + Server CAPI)'}
          </button>
        </form>
      </section>
    </div>
  );
}
