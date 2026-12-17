'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { CATALOG_PRODUCTS, type CatalogProduct } from '@/lib/catalog';
import { useStorefront } from '@/context/StorefrontContext';

const CATEGORIES = ['All', 'Hoodies', 'Tees', 'Stickers', 'Posters'] as const;

export function DiscoveryCatalog() {
  const { telemetry, addToCart, brandId, snapshot } = useStorefront();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const seenIdsRef = useRef<Set<string>>(new Set());
  const pendingImpressionRef = useRef<Map<string, { product: CatalogProduct; position: number }>>(
    new Map(),
  );
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CATALOG_PRODUCTS.filter((p) => {
      const catMatch = selectedCategory === 'All' || p.category === selectedCategory;
      const textMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.artistName.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [query, selectedCategory]);

  // Shared single IntersectionObserver batching visible product impressions without scroll jank.
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const flushImpressions = () => {
      if (pendingImpressionRef.current.size === 0) return;
      const items = Array.from(pendingImpressionRef.current.values()).map(
        ({ product, position }) => ({
          productId: product.id,
          sku: product.sku,
          title: product.title,
          artistId: product.artistId,
          category: product.category,
          price: product.price,
          currency: product.currency,
          position,
        }),
      );
      pendingImpressionRef.current.clear();

      telemetry.track('ProductListImpression', {
        listId: `discovery_${selectedCategory.toLowerCase()}`,
        listName: `Creator Discovery (${selectedCategory})`,
        items,
      });
    };

    const timer = setInterval(flushImpressions, 900);

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const id = (entry.target as HTMLElement).dataset.productId;
          if (!id || seenIdsRef.current.has(id)) continue;

          const idx = filteredProducts.findIndex((p) => p.id === id);
          const product = filteredProducts[idx];
          if (!product) continue;

          seenIdsRef.current.add(id);
          pendingImpressionRef.current.set(id, { product, position: idx });
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.45 },
    );

    for (const product of filteredProducts) {
      const el = cardRefs.current.get(product.id);
      if (el && !seenIdsRef.current.has(product.id)) {
        observer.observe(el);
      }
    }

    return () => {
      clearInterval(timer);
      flushImpressions();
      observer.disconnect();
    };
  }, [filteredProducts, selectedCategory, telemetry]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    telemetry.track('SearchExecuted', {
      query: query.trim(),
      resultCount: filteredProducts.length,
      categoryFilter: selectedCategory,
    });
  };

  const handleCategoryClick = (cat: string) => {
    setSelectedCategory(cat);
    const count = CATALOG_PRODUCTS.filter(
      (p) =>
        (cat === 'All' || p.category === cat) &&
        (!query.trim() || p.title.toLowerCase().includes(query.trim().toLowerCase())),
    ).length;

    telemetry.track('SearchExecuted', {
      query: query.trim(),
      resultCount: count,
      categoryFilter: cat,
    });
  };

  return (
    <div>
      <section className="hero-banner">
        <div>
          <h1>
            {brandId === 'redbubble' ? 'Redbubble' : 'TeePublic'} Storefront Telemetry Lab
          </h1>
          <div className="muted-text">
            Mode: <strong>{snapshot.brand.renderStrategyLabel}</strong> · Write Key:{' '}
            <code>{snapshot.brand.rudderWriteKey}</code> · 1P Collector:{' '}
            <code>{snapshot.brand.collectorEndpoint}</code>
          </div>
        </div>
        <div className="btn-group">
          <Link
            href="/?fbclid=IwAR_DemoClick_CaseSensitive&utm_source=meta&utm_campaign=q4_creator"
            className="btn btn-secondary btn-sm"
          >
            Simulate Paid Ad Click (?fbclid)
          </Link>
        </div>
      </section>

      <div className="search-toolbar">
        <form onSubmit={handleSearchSubmit} className="search-form">
          <input
            type="search"
            data-testid="search-input"
            className="input-field"
            placeholder="Search creator designs (e.g., Space Cat, Ramen)..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" data-testid="search-submit" className="btn btn-secondary">
            Search
          </button>
        </form>

        <div className="category-pills">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`btn btn-sm ${
                selectedCategory === cat ? 'btn-primary' : 'btn-ghost'
              }`}
              onClick={() => handleCategoryClick(cat)}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="catalog-grid">
        {filteredProducts.map((product) => (
          <article
            key={product.id}
            data-product-id={product.id}
            data-testid={`product-card-${product.id}`}
            ref={(el) => {
              if (el) {
                cardRefs.current.set(product.id, el);
              } else {
                cardRefs.current.delete(product.id);
              }
            }}
            className="product-card"
          >
            <Link
              href={`/product/${product.id}`}
              className="product-art"
              style={{
                background: `linear-gradient(135deg, ${product.accentColor}, #0f172a)`,
              }}
            >
              <span className="art-badge">{product.badge}</span>
              <span className="art-sku">{product.sku}</span>
            </Link>

            <div className="product-body">
              <div className="muted-text">
                {product.category} · by {product.artistName}
              </div>
              <Link
                href={`/product/${product.id}`}
                data-testid={`product-link-${product.id}`}
                className="product-title"
              >
                {product.title}
              </Link>
              <div className="product-footer">
                <span className="price-tag">${product.price.toFixed(2)}</span>
                <button
                  type="button"
                  data-testid={`quick-add-${product.id}`}
                  className="btn btn-secondary btn-sm"
                  onClick={() => addToCart(product, 'quick_add')}
                >
                  + Add to Cart
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
