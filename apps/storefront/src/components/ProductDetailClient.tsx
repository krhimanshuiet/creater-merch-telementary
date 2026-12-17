'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { CatalogProduct } from '@/lib/catalog';
import { useStorefront } from '@/context/StorefrontContext';

export function ProductDetailClient({ product }: { product: CatalogProduct }) {
  const { telemetry, addToCart, simulateLegacyBlockingAddToCart } = useStorefront();
  const trackedProductRef = useRef<string | null>(null);
  const [addedBanner, setAddedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (trackedProductRef.current === product.id) return;
    trackedProductRef.current = product.id;

    telemetry.track('ProductViewed', {
      productId: product.id,
      sku: product.sku,
      title: product.title,
      artistId: product.artistId,
      category: product.category,
      price: product.price,
      currency: product.currency,
    });
  }, [product, telemetry]);

  return (
    <div className="pdp-layout">
      <div
        className="pdp-artwork"
        style={{
          background: `linear-gradient(135deg, ${product.accentColor}, #0f172a)`,
        }}
      >
        <span className="art-badge">{product.badge}</span>
        <div>
          <div className="art-sku">{product.sku}</div>
          <div className="muted-text">Designed by {product.artistName}</div>
        </div>
      </div>

      <div className="pdp-panel">
        <div className="muted-text" style={{ marginBottom: '0.4rem' }}>
          <Link href="/">← Back to Discovery</Link> · {product.category}
        </div>
        <h1 style={{ margin: '0 0 0.5rem' }}>{product.title}</h1>
        <p className="muted-text">{product.description}</p>
        <div className="price-tag" style={{ fontSize: '1.5rem', marginTop: '0.75rem' }}>
          ${product.price.toFixed(2)} {product.currency}
        </div>

        <div className="pdp-actions">
          <button
            type="button"
            data-testid="pdp-add-to-cart"
            className="btn btn-primary"
            onClick={() => {
              addToCart(product, 'pdp');
              setAddedBanner('Added via Typed SDK (deferred past paint, < 2ms handler).');
            }}
          >
            Add to Cart (Typed SDK)
          </button>

          <button
            type="button"
            data-testid="pdp-legacy-blocking-add"
            className="btn btn-warn"
            onClick={() => {
              simulateLegacyBlockingAddToCart(product);
              setAddedBanner(
                'Added via Legacy Sync DOM-Scraping Simulation (~65ms Long Task recorded in INP tab).',
              );
            }}
          >
            Simulate Legacy Blocking Pixel (INP Spike)
          </button>

          <Link href="/checkout" className="btn btn-secondary" data-testid="pdp-go-checkout">
            Proceed to Checkout →
          </Link>
        </div>

        {addedBanner && (
          <p className="text-ok" style={{ marginTop: '0.85rem', fontSize: '0.84rem' }}>
            {addedBanner}
          </p>
        )}
      </div>
    </div>
  );
}
