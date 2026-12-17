import type { TrackEnvelope } from './schemas';

export type PixelMigrationMode = 'migrated_sgtm_cloud' | 'legacy_client_pixels';

export interface DataLayerLogEntry {
  id: string;
  event: string;
  eventId?: string;
  pushedAt: string;
  blockedByConsent: boolean;
  payload: Record<string, unknown> | unknown[];
}

export interface TagInventoryItem {
  id: string;
  name: string;
  container: 'client_gtm' | 'server_gtm';
  trigger: string;
  status: 'active_typed' | 'active_server' | 'retired_to_sgtm' | 'active_legacy';
  impactNote: string;
}

const ECOMMERCE_GA4_EVENTS = new Set([
  'view_item_list',
  'view_item',
  'add_to_cart',
  'remove_from_cart',
  'begin_checkout',
  'purchase',
]);

export function isGa4EcommerceEvent(ga4EventName: string): boolean {
  return ECOMMERCE_GA4_EVENTS.has(ga4EventName);
}

/**
 * Returns the Articore-style client/server GTM tag inventory showing how redundant
 * client-side pixels and fragile DOM scrapers are retired to sGTM / RudderStack Cloud.
 */
export function getTagInventory(mode: PixelMigrationMode): TagInventoryItem[] {
  const isMigrated = mode === 'migrated_sgtm_cloud';

  return [
    {
      id: 'tag_gcmv2_orchestrator',
      name: 'Google Consent Mode v2 Default/Update Bridge',
      container: 'client_gtm',
      trigger: 'Consent Initialization (Before All Tags)',
      status: 'active_typed',
      impactNote: 'Blocks tags pre-consent; enforces GPC opt-out',
    },
    {
      id: 'tag_client_gtm_bridge',
      name: 'Client GTM Sandboxed DataLayer Bridge (client-datalayer-bridge-tag.js)',
      container: 'client_gtm',
      trigger: 'Custom Event: ^(view_item|add_to_cart|begin_checkout|purchase)$',
      status: 'active_typed',
      impactNote: 'Reads typed dataLayer props (zero CSS/DOM scraping)',
    },
    {
      id: 'tag_legacy_meta_pixel',
      name: 'Legacy Client Meta Pixel Custom HTML (fbevents.js)',
      container: 'client_gtm',
      trigger: 'AddToCart / Purchase',
      status: isMigrated ? 'retired_to_sgtm' : 'active_legacy',
      impactNote: isMigrated
        ? 'Retired -> Routed via sGTM + CAPI (~32ms TBT saved)'
        : 'Legacy active: adds 3P JS overhead & ad-blocker loss',
    },
    {
      id: 'tag_legacy_dom_scraper',
      name: 'Legacy DOM Click Trigger (.btn-cart textContent scraper)',
      container: 'client_gtm',
      trigger: 'All Elements Click',
      status: isMigrated ? 'retired_to_sgtm' : 'active_legacy',
      impactNote: isMigrated
        ? 'Retired -> Replaced by typed AddedToCart mutation event'
        : 'Legacy active: fragile CSS selector + synchronous reflow',
    },
    {
      id: 'tag_legacy_gads_retargeting',
      name: 'Legacy Client Google Ads Remarketing Pixel',
      container: 'client_gtm',
      trigger: 'All Pages / Product View',
      status: isMigrated ? 'retired_to_sgtm' : 'active_legacy',
      impactNote: isMigrated
        ? 'Retired -> Server-side Enhanced Conversions via sGTM'
        : 'Legacy active: extra 3P cookie sync requests',
    },
    {
      id: 'tag_sgtm_capi_dedup',
      name: 'sGTM Meta CAPI Dedup Template (capi-dedup-tag.js)',
      container: 'server_gtm',
      trigger: '1P /api/collect Stream (x-consent-ad-storage = granted)',
      status: 'active_server',
      impactNote: 'Runs in sGTM sandbox; sets HttpOnly _fbc & deduplicates on event_id',
    },
  ];
}

interface RawItem {
  productId?: string;
  sku?: string;
  title?: string;
  artistId?: string;
  category?: string;
  price?: number;
  quantity?: number;
  position?: number;
}

function toGa4Item(item: RawItem, index?: number) {
  return {
    item_id: item.productId ?? item.sku ?? 'unknown',
    item_sku: item.sku,
    item_name: item.title ?? 'Unknown Artwork',
    item_brand: item.artistId ?? 'independent_creator',
    item_category: item.category,
    price: item.price ?? 0,
    quantity: item.quantity ?? 1,
    ...(item.position !== undefined || index !== undefined
      ? { index: item.position ?? index }
      : {}),
  };
}

/**
 * Translates a typed SDK envelope into a canonical GA4 Ecommerce dataLayer object.
 */
export function toGa4DataLayerEvent(envelope: TrackEnvelope): Record<string, unknown> {
  const props = envelope.properties as Record<string, unknown>;
  const base = {
    event_id: envelope.eventId,
    brand_id: envelope.brandId,
    render_mode: envelope.context.page.renderMode,
  };

  switch (envelope.event) {
    case 'PageViewed':
      return {
        ...base,
        event: 'page_view',
        page_path: props.path ?? envelope.context.page.path,
        page_location: envelope.context.page.url,
        page_title: props.title ?? envelope.context.page.title,
      };

    case 'ProductListImpression': {
      const items = Array.isArray(props.items)
        ? (props.items as RawItem[]).map((it, i) => toGa4Item(it, i))
        : [];
      return {
        ...base,
        event: 'view_item_list',
        ecommerce: {
          item_list_id: props.listId,
          item_list_name: props.listName,
          items,
        },
      };
    }

    case 'SearchExecuted':
      return {
        ...base,
        event: 'search',
        search_term: props.query ?? '',
        result_count: props.resultCount ?? 0,
        ...(props.categoryFilter ? { category_filter: props.categoryFilter } : {}),
      };

    case 'ProductViewed':
      return {
        ...base,
        event: 'view_item',
        ecommerce: {
          currency: props.currency ?? 'USD',
          value: Number(props.price ?? 0),
          items: [toGa4Item(props as RawItem)],
        },
      };

    case 'AddedToCart':
      return {
        ...base,
        event: 'add_to_cart',
        ecommerce: {
          currency: props.currency ?? 'USD',
          value: Number(props.price ?? 0) * Number(props.quantity ?? 1),
          items: [toGa4Item(props as RawItem)],
        },
      };

    case 'RemovedFromCart':
      return {
        ...base,
        event: 'remove_from_cart',
        ecommerce: {
          currency: props.currency ?? 'USD',
          value: Number(props.cartValue ?? 0),
          items: [toGa4Item(props as RawItem)],
        },
      };

    case 'CheckoutStarted': {
      const items = Array.isArray(props.items)
        ? (props.items as RawItem[]).map((it, i) => toGa4Item(it, i))
        : [];
      return {
        ...base,
        event: 'begin_checkout',
        ecommerce: {
          currency: props.currency ?? 'USD',
          value: Number(props.cartValue ?? 0),
          items,
        },
      };
    }

    case 'PurchaseCompleted': {
      const items = Array.isArray(props.items)
        ? (props.items as RawItem[]).map((it, i) => toGa4Item(it, i))
        : [];
      return {
        ...base,
        event: 'purchase',
        ecommerce: {
          transaction_id: props.orderId,
          value: Number(props.revenue ?? 0),
          tax: Number(props.tax ?? 0),
          shipping: Number(props.shipping ?? 0),
          currency: props.currency ?? 'USD',
          items,
        },
      };
    }

    default:
      return {
        ...base,
        event: envelope.event,
        properties: props,
      };
  }
}
