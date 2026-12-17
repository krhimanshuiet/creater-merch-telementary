'use client';

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  TelemetryClient,
  type BrandId,
  type InspectorSnapshot,
  type LineItem,
} from '@merch/telemetry-sdk';
import type { CatalogProduct } from '@/lib/catalog';

export interface CartItem {
  product: CatalogProduct;
  quantity: number;
}

export interface InteractionSample {
  id: string;
  label: string;
  mode: 'typed_sdk' | 'legacy_sync_dom';
  handlerDurationMs: number;
  recordedAt: string;
}

export interface LongTaskEntry {
  id: string;
  name: string;
  durationMs: number;
  startTimeMs: number;
}

interface StorefrontContextValue {
  telemetry: TelemetryClient;
  snapshot: InspectorSnapshot;
  brandId: BrandId;
  switchBrand: (brandId: BrandId) => void;
  cart: CartItem[];
  cartTotal: number;
  itemCount: number;
  addToCart: (product: CatalogProduct, source?: 'pdp' | 'quick_add' | 'legacy_dom') => void;
  simulateLegacyBlockingAddToCart: (product: CatalogProduct) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
  toLineItems: () => LineItem[];
  slowCmpMs: number;
  setSlowCmpMs: (ms: number) => void;
  cmpReady: boolean;
  preferencesOpen: boolean;
  setPreferencesOpen: (open: boolean) => void;
  inspectorOpen: boolean;
  setInspectorOpen: (open: boolean) => void;
  interactionSamples: InteractionSample[];
  longTasks: LongTaskEntry[];
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

const CART_STORAGE_KEY = 'cm_demo_cart_v1';

function RouteAndClickIdTracker({
  telemetry,
  brandId,
  onDetectSlowCmp,
}: {
  telemetry: TelemetryClient;
  brandId: BrandId;
  onDetectSlowCmp: (ms: number) => void;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedRef = useRef<string | null>(null);
  const initialRenderDoneRef = useRef(false);

  const searchString = searchParams?.toString() ?? '';

  useEffect(() => {
    if (searchParams?.get('slowCmp') === '1') {
      onDetectSlowCmp(1800);
    }
    if (searchString) {
      telemetry.captureClickIdsFromUrl(`?${searchString}`);
    }
  }, [searchString, searchParams, telemetry, onDetectSlowCmp]);

  useEffect(() => {
    const fullUrl = searchString ? `${pathname}?${searchString}` : pathname;
    if (lastTrackedRef.current === fullUrl) {
      return;
    }

    const isInitialLoad = !initialRenderDoneRef.current;
    initialRenderDoneRef.current = true;
    lastTrackedRef.current = fullUrl;

    const renderMode: 'ssr' | 'spa' =
      brandId === 'redbubble' && isInitialLoad ? 'ssr' : 'spa';

    telemetry.page({
      path: pathname || '/',
      routePattern: pathname?.startsWith('/product/') ? '/product/[id]' : pathname || '/',
      title: typeof document !== 'undefined' ? document.title : 'CreatorMerch Storefront',
      renderMode,
      referrer: typeof document !== 'undefined' ? document.referrer || undefined : undefined,
    });
  }, [pathname, searchString, telemetry, brandId]);

  return null;
}

export function StorefrontProvider({ children }: { children: React.ReactNode }) {
  const [telemetry] = useState(
    () =>
      new TelemetryClient({
        brandId: 'redbubble',
        consentMode: 'basic',
        maxBatchSize: 5,
        flushIntervalMs: 1200,
      }),
  );

  const [snapshot, setSnapshot] = useState<InspectorSnapshot>(() =>
    telemetry.getInspectorSnapshot(),
  );
  const [brandId, setBrandId] = useState<BrandId>('redbubble');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [slowCmpMs, setSlowCmpMs] = useState<number>(0);
  const [cmpReady, setCmpReady] = useState<boolean>(true);
  const [preferencesOpen, setPreferencesOpen] = useState<boolean>(false);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [interactionSamples, setInteractionSamples] = useState<InteractionSample[]>([]);
  const [longTasks, setLongTasks] = useState<LongTaskEntry[]>([]);

  useEffect(() => {
    const unsubscribe = telemetry.subscribeInspector(setSnapshot);
    return () => {
      unsubscribe();
    };
  }, [telemetry]);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        setCart(JSON.parse(saved) as CartItem[]);
      }
    } catch {
      // Ignore storage access errors in restricted modes.
    }
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore.
    }
  }, [cart]);

  useEffect(() => {
    if (slowCmpMs <= 0) {
      setCmpReady(true);
      return;
    }

    setCmpReady(false);
    const timer = setTimeout(() => {
      setCmpReady(true);
    }, slowCmpMs);

    return () => clearTimeout(timer);
  }, [slowCmpMs, snapshot.consent.status]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof PerformanceObserver === 'undefined') {
      return;
    }

    let observer: PerformanceObserver | undefined;
    try {
      observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        if (entries.length === 0) return;
        setLongTasks((prev) => [
          ...entries.map((entry, idx) => ({
            id: `${entry.startTime}-${idx}`,
            name: entry.name || 'longtask',
            durationMs: Number(entry.duration.toFixed(1)),
            startTimeMs: Number(entry.startTime.toFixed(1)),
          })),
          ...prev,
        ].slice(0, 20));
      });
      observer.observe({ entryTypes: ['longtask'] });
    } catch {
      // Ignore unsupported entryType in older browsers.
    }

    return () => {
      observer?.disconnect();
    };
  }, []);

  const switchBrand = useCallback(
    (nextBrand: BrandId) => {
      setBrandId(nextBrand);
      telemetry.setBrand(nextBrand);
    },
    [telemetry],
  );

  const recordSample = useCallback(
    (label: string, mode: 'typed_sdk' | 'legacy_sync_dom', startPerf: number) => {
      const duration = Number((performance.now() - startPerf).toFixed(2));
      setInteractionSamples((prev) =>
        [
          {
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            label,
            mode,
            handlerDurationMs: duration,
            recordedAt: new Date().toISOString(),
          },
          ...prev,
        ].slice(0, 15),
      );
    },
    [],
  );

  const addToCart = useCallback(
    (product: CatalogProduct, source: 'pdp' | 'quick_add' | 'legacy_dom' = 'pdp') => {
      const t0 = performance.now();
      let updatedCartValue = 0;

      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        const next = existing
          ? prev.map((item) =>
              item.product.id === product.id
                ? { ...item, quantity: item.quantity + 1 }
                : item,
            )
          : [...prev, { product, quantity: 1 }];
        updatedCartValue = next.reduce(
          (sum, item) => sum + item.product.price * item.quantity,
          0,
        );
        return next;
      });

      const currentTotal =
        updatedCartValue ||
        cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0) +
          product.price;

      telemetry.track('AddedToCart', {
        productId: product.id,
        sku: product.sku,
        title: product.title,
        artistId: product.artistId,
        quantity: 1,
        price: product.price,
        cartValue: Number(currentTotal.toFixed(2)),
        currency: product.currency,
        instrumentationSource: source === 'legacy_dom' ? 'legacy_dom_sim' : 'typed_sdk',
      });

      recordSample(`AddToCart (${product.sku})`, 'typed_sdk', t0);
    },
    [cart, telemetry, recordSample],
  );

  /**
   * Intentionally demonstrates why synchronous legacy pixels + DOM scraping + heavy serialization
   * inside click handlers spike INP processing time (> 50ms Long Task).
   */
  const simulateLegacyBlockingAddToCart = useCallback(
    (product: CatalogProduct) => {
      const t0 = performance.now();
      // Simulate synchronous DOM scraping + heavy 3P tag eval blocking main thread (~65ms).
      const deadline = performance.now() + 65;
      let scraped = '';
      while (performance.now() < deadline) {
        const el = document.querySelector('h1');
        scraped = el?.textContent ?? product.title;
      }

      setCart((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        return existing
          ? prev.map((item) =>
              item.product.id === product.id
                ? { ...item, quantity: item.quantity + 1 }
                : item,
            )
          : [...prev, { product, quantity: 1 }];
      });

      const approxTotal =
        cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0) +
        product.price;

      telemetry.track('AddedToCart', {
        productId: product.id,
        sku: product.sku,
        title: scraped || product.title,
        artistId: product.artistId,
        quantity: 1,
        price: product.price,
        cartValue: Number(approxTotal.toFixed(2)),
        currency: product.currency,
        instrumentationSource: 'legacy_dom_sim',
      });

      recordSample(`Legacy Sync Pixel (${product.sku})`, 'legacy_sync_dom', t0);
    },
    [cart, telemetry, recordSample],
  );

  const removeFromCart = useCallback(
    (productId: string) => {
      const target = cart.find((item) => item.product.id === productId);
      if (!target) return;

      const nextCart = cart.filter((item) => item.product.id !== productId);
      const nextTotal = nextCart.reduce(
        (sum, item) => sum + item.product.price * item.quantity,
        0,
      );
      setCart(nextCart);

      telemetry.track('RemovedFromCart', {
        productId: target.product.id,
        sku: target.product.sku,
        quantity: target.quantity,
        cartValue: Number(nextTotal.toFixed(2)),
        currency: target.product.currency,
      });
    },
    [cart, telemetry],
  );

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toLineItems = useCallback((): LineItem[] => {
    return cart.map((item) => ({
      productId: item.product.id,
      sku: item.product.sku,
      title: item.product.title,
      artistId: item.product.artistId,
      category: item.product.category,
      price: item.product.price,
      quantity: item.quantity,
      currency: item.product.currency,
    }));
  }, [cart]);

  const cartTotal = useMemo(
    () =>
      Number(
        cart
          .reduce((sum, item) => sum + item.product.price * item.quantity, 0)
          .toFixed(2),
      ),
    [cart],
  );

  const itemCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart],
  );

  const value: StorefrontContextValue = {
    telemetry,
    snapshot,
    brandId,
    switchBrand,
    cart,
    cartTotal,
    itemCount,
    addToCart,
    simulateLegacyBlockingAddToCart,
    removeFromCart,
    clearCart,
    toLineItems,
    slowCmpMs,
    setSlowCmpMs,
    cmpReady,
    preferencesOpen,
    setPreferencesOpen,
    inspectorOpen,
    setInspectorOpen,
    interactionSamples,
    longTasks,
  };

  return (
    <StorefrontContext.Provider value={value}>
      <Suspense fallback={null}>
        <RouteAndClickIdTracker
          telemetry={telemetry}
          brandId={brandId}
          onDetectSlowCmp={setSlowCmpMs}
        />
      </Suspense>
      {children}
    </StorefrontContext.Provider>
  );
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (!ctx) {
    throw new Error('useStorefront must be used inside StorefrontProvider');
  }
  return ctx;
}
