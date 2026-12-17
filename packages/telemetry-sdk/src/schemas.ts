import { z } from 'zod';

export const BrandIdSchema = z.enum(['redbubble', 'teepublic']);
export type BrandId = z.infer<typeof BrandIdSchema>;

export const CurrencySchema = z.enum(['USD', 'AUD', 'EUR', 'GBP']);
export type Currency = z.infer<typeof CurrencySchema>;

export const LineItemSchema = z.object({
  productId: z.string().min(1),
  sku: z.string().min(1),
  title: z.string().min(1),
  artistId: z.string().min(1),
  category: z.string().min(1),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive(),
  currency: CurrencySchema,
});
export type LineItem = z.infer<typeof LineItemSchema>;

export const ImpressionItemSchema = LineItemSchema.omit({ quantity: true }).extend({
  position: z.number().int().nonnegative(),
});
export type ImpressionItem = z.infer<typeof ImpressionItemSchema>;

export const EventSchemas = {
  PageViewed: z.object({
    path: z.string().min(1),
    routePattern: z.string().min(1),
    title: z.string(),
    renderMode: z.enum(['ssr', 'spa']),
    referrer: z.string().optional(),
  }),
  ProductListImpression: z.object({
    listId: z.string().min(1),
    listName: z.string().min(1),
    items: z.array(ImpressionItemSchema).min(1),
  }),
  SearchExecuted: z.object({
    query: z.string(),
    resultCount: z.number().int().nonnegative(),
    categoryFilter: z.string().optional(),
  }),
  ProductViewed: z.object({
    productId: z.string().min(1),
    sku: z.string().min(1),
    title: z.string().min(1),
    artistId: z.string().min(1),
    category: z.string().min(1),
    price: z.number().nonnegative(),
    currency: CurrencySchema,
  }),
  AddedToCart: z.object({
    productId: z.string().min(1),
    sku: z.string().min(1),
    title: z.string().min(1),
    artistId: z.string().min(1),
    quantity: z.number().int().positive(),
    price: z.number().nonnegative(),
    cartValue: z.number().nonnegative(),
    currency: CurrencySchema,
    instrumentationSource: z.enum(['typed_sdk', 'legacy_dom_sim']).default('typed_sdk'),
  }),
  RemovedFromCart: z.object({
    productId: z.string().min(1),
    sku: z.string().min(1),
    quantity: z.number().int().positive(),
    cartValue: z.number().nonnegative(),
    currency: CurrencySchema,
  }),
  CheckoutStarted: z.object({
    cartValue: z.number().nonnegative(),
    currency: CurrencySchema,
    itemCount: z.number().int().positive(),
    items: z.array(LineItemSchema).min(1),
  }),
  PurchaseCompleted: z.object({
    orderId: z.string().min(1),
    revenue: z.number().nonnegative(),
    tax: z.number().nonnegative(),
    shipping: z.number().nonnegative(),
    currency: CurrencySchema,
    items: z.array(LineItemSchema).min(1),
    paymentMethod: z.enum(['card', 'paypal', 'apple_pay']),
  }),
} as const;

export type TelemetryEventName = keyof typeof EventSchemas;

export type TelemetryEventMap = {
  [K in TelemetryEventName]: z.input<(typeof EventSchemas)[K]>;
};

export type ValidatedEventMap = {
  [K in TelemetryEventName]: z.output<(typeof EventSchemas)[K]>;
};

export const GcmV2SignalsSchema = z.object({
  analytics_storage: z.enum(['granted', 'denied']),
  ad_storage: z.enum(['granted', 'denied']),
  ad_user_data: z.enum(['granted', 'denied']),
  ad_personalization: z.enum(['granted', 'denied']),
});
export type GcmV2Signals = z.infer<typeof GcmV2SignalsSchema>;

export const ConsentRecordSchema = z.object({
  status: z.enum(['pending', 'resolved']),
  mode: z.enum(['basic', 'advanced']),
  analytics: z.boolean(),
  marketing: z.boolean(),
  gpcApplied: z.boolean(),
  gcmV2: GcmV2SignalsSchema,
  updatedAt: z.string().optional(),
});
export type ConsentSnapshot = z.infer<typeof ConsentRecordSchema>;

export const ClickIdContextSchema = z.object({
  fbclid: z.string().optional(),
  gclid: z.string().optional(),
  ttclid: z.string().optional(),
  fbc: z.string().optional(),
  fbp: z.string().optional(),
  utmSource: z.string().optional(),
  utmMedium: z.string().optional(),
  utmCampaign: z.string().optional(),
});
export type ClickIdContext = z.infer<typeof ClickIdContextSchema>;

export const TrackEnvelopeSchema = z.object({
  eventId: z.string().min(1),
  type: z.enum(['track', 'page', 'identify']),
  event: z.string().min(1),
  brandId: BrandIdSchema,
  timestamp: z.string().min(1),
  clientTimestampMs: z.number().int().positive(),
  anonymousId: z.string().nullable(),
  userId: z.string().nullable(),
  properties: z.record(z.unknown()),
  context: z.object({
    page: z.object({
      path: z.string(),
      url: z.string(),
      title: z.string(),
      renderMode: z.enum(['ssr', 'spa']),
    }),
    clickIds: ClickIdContextSchema,
    consent: ConsentRecordSchema,
    externalIds: z
      .array(
        z.object({
          type: z.string(),
          id: z.string(),
        }),
      )
      .optional(),
    hashedEmail: z.string().optional(),
    rudderWriteKey: z.string(),
    sdkVersion: z.string(),
  }),
  meta: z.object({
    deliveryMode: z.enum(['batch', 'keepalive', 'sendBeacon', 'cookieless_ping']),
    processingMs: z.number().nonnegative(),
    queuedPreConsent: z.boolean(),
  }),
});
export type TrackEnvelope = z.infer<typeof TrackEnvelopeSchema>;

export const CollectBatchRequestSchema = z.object({
  sentAt: z.string().min(1),
  batch: z.array(TrackEnvelopeSchema).min(1),
});
export type CollectBatchRequest = z.infer<typeof CollectBatchRequestSchema>;

/**
 * Validates an event payload at runtime against its canonical Zod schema.
 */
export function validateEventPayload<K extends TelemetryEventName>(
  event: K,
  payload: TelemetryEventMap[K],
): ValidatedEventMap[K] {
  const schema = EventSchemas[event];
  return schema.parse(payload) as ValidatedEventMap[K];
}
