import { z } from 'zod';
export declare const BrandIdSchema: z.ZodEnum<["redbubble", "teepublic"]>;
export type BrandId = z.infer<typeof BrandIdSchema>;
export declare const CurrencySchema: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
export type Currency = z.infer<typeof CurrencySchema>;
export declare const LineItemSchema: z.ZodObject<{
    productId: z.ZodString;
    sku: z.ZodString;
    title: z.ZodString;
    artistId: z.ZodString;
    category: z.ZodString;
    price: z.ZodNumber;
    quantity: z.ZodNumber;
    currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
}, "strip", z.ZodTypeAny, {
    productId: string;
    sku: string;
    title: string;
    artistId: string;
    category: string;
    price: number;
    quantity: number;
    currency: "USD" | "AUD" | "EUR" | "GBP";
}, {
    productId: string;
    sku: string;
    title: string;
    artistId: string;
    category: string;
    price: number;
    quantity: number;
    currency: "USD" | "AUD" | "EUR" | "GBP";
}>;
export type LineItem = z.infer<typeof LineItemSchema>;
export declare const ImpressionItemSchema: z.ZodObject<Omit<{
    productId: z.ZodString;
    sku: z.ZodString;
    title: z.ZodString;
    artistId: z.ZodString;
    category: z.ZodString;
    price: z.ZodNumber;
    quantity: z.ZodNumber;
    currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
}, "quantity"> & {
    position: z.ZodNumber;
}, "strip", z.ZodTypeAny, {
    productId: string;
    sku: string;
    title: string;
    artistId: string;
    category: string;
    price: number;
    currency: "USD" | "AUD" | "EUR" | "GBP";
    position: number;
}, {
    productId: string;
    sku: string;
    title: string;
    artistId: string;
    category: string;
    price: number;
    currency: "USD" | "AUD" | "EUR" | "GBP";
    position: number;
}>;
export type ImpressionItem = z.infer<typeof ImpressionItemSchema>;
export declare const EventSchemas: {
    readonly PageViewed: z.ZodObject<{
        path: z.ZodString;
        routePattern: z.ZodString;
        title: z.ZodString;
        renderMode: z.ZodEnum<["ssr", "spa"]>;
        referrer: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        path: string;
        title: string;
        routePattern: string;
        renderMode: "ssr" | "spa";
        referrer?: string | undefined;
    }, {
        path: string;
        title: string;
        routePattern: string;
        renderMode: "ssr" | "spa";
        referrer?: string | undefined;
    }>;
    readonly ProductListImpression: z.ZodObject<{
        listId: z.ZodString;
        listName: z.ZodString;
        items: z.ZodArray<z.ZodObject<Omit<{
            productId: z.ZodString;
            sku: z.ZodString;
            title: z.ZodString;
            artistId: z.ZodString;
            category: z.ZodString;
            price: z.ZodNumber;
            quantity: z.ZodNumber;
            currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
        }, "quantity"> & {
            position: z.ZodNumber;
        }, "strip", z.ZodTypeAny, {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
            position: number;
        }, {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
            position: number;
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
        listId: string;
        listName: string;
        items: {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
            position: number;
        }[];
    }, {
        listId: string;
        listName: string;
        items: {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
            position: number;
        }[];
    }>;
    readonly SearchExecuted: z.ZodObject<{
        query: z.ZodString;
        resultCount: z.ZodNumber;
        categoryFilter: z.ZodOptional<z.ZodString>;
    }, "strip", z.ZodTypeAny, {
        query: string;
        resultCount: number;
        categoryFilter?: string | undefined;
    }, {
        query: string;
        resultCount: number;
        categoryFilter?: string | undefined;
    }>;
    readonly ProductViewed: z.ZodObject<{
        productId: z.ZodString;
        sku: z.ZodString;
        title: z.ZodString;
        artistId: z.ZodString;
        category: z.ZodString;
        price: z.ZodNumber;
        currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
    }, "strip", z.ZodTypeAny, {
        productId: string;
        sku: string;
        title: string;
        artistId: string;
        category: string;
        price: number;
        currency: "USD" | "AUD" | "EUR" | "GBP";
    }, {
        productId: string;
        sku: string;
        title: string;
        artistId: string;
        category: string;
        price: number;
        currency: "USD" | "AUD" | "EUR" | "GBP";
    }>;
    readonly AddedToCart: z.ZodObject<{
        productId: z.ZodString;
        sku: z.ZodString;
        title: z.ZodString;
        artistId: z.ZodString;
        quantity: z.ZodNumber;
        price: z.ZodNumber;
        cartValue: z.ZodNumber;
        currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
        instrumentationSource: z.ZodDefault<z.ZodEnum<["typed_sdk", "legacy_dom_sim"]>>;
    }, "strip", z.ZodTypeAny, {
        productId: string;
        sku: string;
        title: string;
        artistId: string;
        price: number;
        quantity: number;
        currency: "USD" | "AUD" | "EUR" | "GBP";
        cartValue: number;
        instrumentationSource: "typed_sdk" | "legacy_dom_sim";
    }, {
        productId: string;
        sku: string;
        title: string;
        artistId: string;
        price: number;
        quantity: number;
        currency: "USD" | "AUD" | "EUR" | "GBP";
        cartValue: number;
        instrumentationSource?: "typed_sdk" | "legacy_dom_sim" | undefined;
    }>;
    readonly RemovedFromCart: z.ZodObject<{
        productId: z.ZodString;
        sku: z.ZodString;
        quantity: z.ZodNumber;
        cartValue: z.ZodNumber;
        currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
    }, "strip", z.ZodTypeAny, {
        productId: string;
        sku: string;
        quantity: number;
        currency: "USD" | "AUD" | "EUR" | "GBP";
        cartValue: number;
    }, {
        productId: string;
        sku: string;
        quantity: number;
        currency: "USD" | "AUD" | "EUR" | "GBP";
        cartValue: number;
    }>;
    readonly CheckoutStarted: z.ZodObject<{
        cartValue: z.ZodNumber;
        currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
        itemCount: z.ZodNumber;
        items: z.ZodArray<z.ZodObject<{
            productId: z.ZodString;
            sku: z.ZodString;
            title: z.ZodString;
            artistId: z.ZodString;
            category: z.ZodString;
            price: z.ZodNumber;
            quantity: z.ZodNumber;
            currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
        }, "strip", z.ZodTypeAny, {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }, {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }>, "many">;
    }, "strip", z.ZodTypeAny, {
        currency: "USD" | "AUD" | "EUR" | "GBP";
        items: {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }[];
        cartValue: number;
        itemCount: number;
    }, {
        currency: "USD" | "AUD" | "EUR" | "GBP";
        items: {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }[];
        cartValue: number;
        itemCount: number;
    }>;
    readonly PurchaseCompleted: z.ZodObject<{
        orderId: z.ZodString;
        revenue: z.ZodNumber;
        tax: z.ZodNumber;
        shipping: z.ZodNumber;
        currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
        items: z.ZodArray<z.ZodObject<{
            productId: z.ZodString;
            sku: z.ZodString;
            title: z.ZodString;
            artistId: z.ZodString;
            category: z.ZodString;
            price: z.ZodNumber;
            quantity: z.ZodNumber;
            currency: z.ZodEnum<["USD", "AUD", "EUR", "GBP"]>;
        }, "strip", z.ZodTypeAny, {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }, {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }>, "many">;
        paymentMethod: z.ZodEnum<["card", "paypal", "apple_pay"]>;
    }, "strip", z.ZodTypeAny, {
        currency: "USD" | "AUD" | "EUR" | "GBP";
        items: {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }[];
        orderId: string;
        revenue: number;
        tax: number;
        shipping: number;
        paymentMethod: "card" | "paypal" | "apple_pay";
    }, {
        currency: "USD" | "AUD" | "EUR" | "GBP";
        items: {
            productId: string;
            sku: string;
            title: string;
            artistId: string;
            category: string;
            price: number;
            quantity: number;
            currency: "USD" | "AUD" | "EUR" | "GBP";
        }[];
        orderId: string;
        revenue: number;
        tax: number;
        shipping: number;
        paymentMethod: "card" | "paypal" | "apple_pay";
    }>;
};
export type TelemetryEventName = keyof typeof EventSchemas;
export type TelemetryEventMap = {
    [K in TelemetryEventName]: z.input<(typeof EventSchemas)[K]>;
};
export type ValidatedEventMap = {
    [K in TelemetryEventName]: z.output<(typeof EventSchemas)[K]>;
};
export declare const GcmV2SignalsSchema: z.ZodObject<{
    analytics_storage: z.ZodEnum<["granted", "denied"]>;
    ad_storage: z.ZodEnum<["granted", "denied"]>;
    ad_user_data: z.ZodEnum<["granted", "denied"]>;
    ad_personalization: z.ZodEnum<["granted", "denied"]>;
}, "strip", z.ZodTypeAny, {
    analytics_storage: "granted" | "denied";
    ad_storage: "granted" | "denied";
    ad_user_data: "granted" | "denied";
    ad_personalization: "granted" | "denied";
}, {
    analytics_storage: "granted" | "denied";
    ad_storage: "granted" | "denied";
    ad_user_data: "granted" | "denied";
    ad_personalization: "granted" | "denied";
}>;
export type GcmV2Signals = z.infer<typeof GcmV2SignalsSchema>;
export declare const ConsentRecordSchema: z.ZodObject<{
    status: z.ZodEnum<["pending", "resolved"]>;
    mode: z.ZodEnum<["basic", "advanced"]>;
    analytics: z.ZodBoolean;
    marketing: z.ZodBoolean;
    gpcApplied: z.ZodBoolean;
    gcmV2: z.ZodObject<{
        analytics_storage: z.ZodEnum<["granted", "denied"]>;
        ad_storage: z.ZodEnum<["granted", "denied"]>;
        ad_user_data: z.ZodEnum<["granted", "denied"]>;
        ad_personalization: z.ZodEnum<["granted", "denied"]>;
    }, "strip", z.ZodTypeAny, {
        analytics_storage: "granted" | "denied";
        ad_storage: "granted" | "denied";
        ad_user_data: "granted" | "denied";
        ad_personalization: "granted" | "denied";
    }, {
        analytics_storage: "granted" | "denied";
        ad_storage: "granted" | "denied";
        ad_user_data: "granted" | "denied";
        ad_personalization: "granted" | "denied";
    }>;
    updatedAt: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    status: "pending" | "resolved";
    mode: "basic" | "advanced";
    analytics: boolean;
    marketing: boolean;
    gpcApplied: boolean;
    gcmV2: {
        analytics_storage: "granted" | "denied";
        ad_storage: "granted" | "denied";
        ad_user_data: "granted" | "denied";
        ad_personalization: "granted" | "denied";
    };
    updatedAt?: string | undefined;
}, {
    status: "pending" | "resolved";
    mode: "basic" | "advanced";
    analytics: boolean;
    marketing: boolean;
    gpcApplied: boolean;
    gcmV2: {
        analytics_storage: "granted" | "denied";
        ad_storage: "granted" | "denied";
        ad_user_data: "granted" | "denied";
        ad_personalization: "granted" | "denied";
    };
    updatedAt?: string | undefined;
}>;
export type ConsentSnapshot = z.infer<typeof ConsentRecordSchema>;
export declare const ClickIdContextSchema: z.ZodObject<{
    fbclid: z.ZodOptional<z.ZodString>;
    gclid: z.ZodOptional<z.ZodString>;
    ttclid: z.ZodOptional<z.ZodString>;
    fbc: z.ZodOptional<z.ZodString>;
    fbp: z.ZodOptional<z.ZodString>;
    utmSource: z.ZodOptional<z.ZodString>;
    utmMedium: z.ZodOptional<z.ZodString>;
    utmCampaign: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    fbclid?: string | undefined;
    gclid?: string | undefined;
    ttclid?: string | undefined;
    fbc?: string | undefined;
    fbp?: string | undefined;
    utmSource?: string | undefined;
    utmMedium?: string | undefined;
    utmCampaign?: string | undefined;
}, {
    fbclid?: string | undefined;
    gclid?: string | undefined;
    ttclid?: string | undefined;
    fbc?: string | undefined;
    fbp?: string | undefined;
    utmSource?: string | undefined;
    utmMedium?: string | undefined;
    utmCampaign?: string | undefined;
}>;
export type ClickIdContext = z.infer<typeof ClickIdContextSchema>;
export declare const TrackEnvelopeSchema: z.ZodObject<{
    eventId: z.ZodString;
    type: z.ZodEnum<["track", "page", "identify"]>;
    event: z.ZodString;
    brandId: z.ZodEnum<["redbubble", "teepublic"]>;
    timestamp: z.ZodString;
    clientTimestampMs: z.ZodNumber;
    anonymousId: z.ZodNullable<z.ZodString>;
    userId: z.ZodNullable<z.ZodString>;
    properties: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    context: z.ZodObject<{
        page: z.ZodObject<{
            path: z.ZodString;
            url: z.ZodString;
            title: z.ZodString;
            renderMode: z.ZodEnum<["ssr", "spa"]>;
        }, "strip", z.ZodTypeAny, {
            path: string;
            title: string;
            renderMode: "ssr" | "spa";
            url: string;
        }, {
            path: string;
            title: string;
            renderMode: "ssr" | "spa";
            url: string;
        }>;
        clickIds: z.ZodObject<{
            fbclid: z.ZodOptional<z.ZodString>;
            gclid: z.ZodOptional<z.ZodString>;
            ttclid: z.ZodOptional<z.ZodString>;
            fbc: z.ZodOptional<z.ZodString>;
            fbp: z.ZodOptional<z.ZodString>;
            utmSource: z.ZodOptional<z.ZodString>;
            utmMedium: z.ZodOptional<z.ZodString>;
            utmCampaign: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            fbclid?: string | undefined;
            gclid?: string | undefined;
            ttclid?: string | undefined;
            fbc?: string | undefined;
            fbp?: string | undefined;
            utmSource?: string | undefined;
            utmMedium?: string | undefined;
            utmCampaign?: string | undefined;
        }, {
            fbclid?: string | undefined;
            gclid?: string | undefined;
            ttclid?: string | undefined;
            fbc?: string | undefined;
            fbp?: string | undefined;
            utmSource?: string | undefined;
            utmMedium?: string | undefined;
            utmCampaign?: string | undefined;
        }>;
        consent: z.ZodObject<{
            status: z.ZodEnum<["pending", "resolved"]>;
            mode: z.ZodEnum<["basic", "advanced"]>;
            analytics: z.ZodBoolean;
            marketing: z.ZodBoolean;
            gpcApplied: z.ZodBoolean;
            gcmV2: z.ZodObject<{
                analytics_storage: z.ZodEnum<["granted", "denied"]>;
                ad_storage: z.ZodEnum<["granted", "denied"]>;
                ad_user_data: z.ZodEnum<["granted", "denied"]>;
                ad_personalization: z.ZodEnum<["granted", "denied"]>;
            }, "strip", z.ZodTypeAny, {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            }, {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            }>;
            updatedAt: z.ZodOptional<z.ZodString>;
        }, "strip", z.ZodTypeAny, {
            status: "pending" | "resolved";
            mode: "basic" | "advanced";
            analytics: boolean;
            marketing: boolean;
            gpcApplied: boolean;
            gcmV2: {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            };
            updatedAt?: string | undefined;
        }, {
            status: "pending" | "resolved";
            mode: "basic" | "advanced";
            analytics: boolean;
            marketing: boolean;
            gpcApplied: boolean;
            gcmV2: {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            };
            updatedAt?: string | undefined;
        }>;
        externalIds: z.ZodOptional<z.ZodArray<z.ZodObject<{
            type: z.ZodString;
            id: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            type: string;
            id: string;
        }, {
            type: string;
            id: string;
        }>, "many">>;
        hashedEmail: z.ZodOptional<z.ZodString>;
        rudderWriteKey: z.ZodString;
        sdkVersion: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        page: {
            path: string;
            title: string;
            renderMode: "ssr" | "spa";
            url: string;
        };
        clickIds: {
            fbclid?: string | undefined;
            gclid?: string | undefined;
            ttclid?: string | undefined;
            fbc?: string | undefined;
            fbp?: string | undefined;
            utmSource?: string | undefined;
            utmMedium?: string | undefined;
            utmCampaign?: string | undefined;
        };
        consent: {
            status: "pending" | "resolved";
            mode: "basic" | "advanced";
            analytics: boolean;
            marketing: boolean;
            gpcApplied: boolean;
            gcmV2: {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            };
            updatedAt?: string | undefined;
        };
        rudderWriteKey: string;
        sdkVersion: string;
        externalIds?: {
            type: string;
            id: string;
        }[] | undefined;
        hashedEmail?: string | undefined;
    }, {
        page: {
            path: string;
            title: string;
            renderMode: "ssr" | "spa";
            url: string;
        };
        clickIds: {
            fbclid?: string | undefined;
            gclid?: string | undefined;
            ttclid?: string | undefined;
            fbc?: string | undefined;
            fbp?: string | undefined;
            utmSource?: string | undefined;
            utmMedium?: string | undefined;
            utmCampaign?: string | undefined;
        };
        consent: {
            status: "pending" | "resolved";
            mode: "basic" | "advanced";
            analytics: boolean;
            marketing: boolean;
            gpcApplied: boolean;
            gcmV2: {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            };
            updatedAt?: string | undefined;
        };
        rudderWriteKey: string;
        sdkVersion: string;
        externalIds?: {
            type: string;
            id: string;
        }[] | undefined;
        hashedEmail?: string | undefined;
    }>;
    meta: z.ZodObject<{
        deliveryMode: z.ZodEnum<["batch", "keepalive", "sendBeacon", "cookieless_ping"]>;
        processingMs: z.ZodNumber;
        queuedPreConsent: z.ZodBoolean;
    }, "strip", z.ZodTypeAny, {
        deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
        processingMs: number;
        queuedPreConsent: boolean;
    }, {
        deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
        processingMs: number;
        queuedPreConsent: boolean;
    }>;
}, "strip", z.ZodTypeAny, {
    type: "track" | "page" | "identify";
    eventId: string;
    event: string;
    brandId: "redbubble" | "teepublic";
    timestamp: string;
    clientTimestampMs: number;
    anonymousId: string | null;
    userId: string | null;
    properties: Record<string, unknown>;
    context: {
        page: {
            path: string;
            title: string;
            renderMode: "ssr" | "spa";
            url: string;
        };
        clickIds: {
            fbclid?: string | undefined;
            gclid?: string | undefined;
            ttclid?: string | undefined;
            fbc?: string | undefined;
            fbp?: string | undefined;
            utmSource?: string | undefined;
            utmMedium?: string | undefined;
            utmCampaign?: string | undefined;
        };
        consent: {
            status: "pending" | "resolved";
            mode: "basic" | "advanced";
            analytics: boolean;
            marketing: boolean;
            gpcApplied: boolean;
            gcmV2: {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            };
            updatedAt?: string | undefined;
        };
        rudderWriteKey: string;
        sdkVersion: string;
        externalIds?: {
            type: string;
            id: string;
        }[] | undefined;
        hashedEmail?: string | undefined;
    };
    meta: {
        deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
        processingMs: number;
        queuedPreConsent: boolean;
    };
}, {
    type: "track" | "page" | "identify";
    eventId: string;
    event: string;
    brandId: "redbubble" | "teepublic";
    timestamp: string;
    clientTimestampMs: number;
    anonymousId: string | null;
    userId: string | null;
    properties: Record<string, unknown>;
    context: {
        page: {
            path: string;
            title: string;
            renderMode: "ssr" | "spa";
            url: string;
        };
        clickIds: {
            fbclid?: string | undefined;
            gclid?: string | undefined;
            ttclid?: string | undefined;
            fbc?: string | undefined;
            fbp?: string | undefined;
            utmSource?: string | undefined;
            utmMedium?: string | undefined;
            utmCampaign?: string | undefined;
        };
        consent: {
            status: "pending" | "resolved";
            mode: "basic" | "advanced";
            analytics: boolean;
            marketing: boolean;
            gpcApplied: boolean;
            gcmV2: {
                analytics_storage: "granted" | "denied";
                ad_storage: "granted" | "denied";
                ad_user_data: "granted" | "denied";
                ad_personalization: "granted" | "denied";
            };
            updatedAt?: string | undefined;
        };
        rudderWriteKey: string;
        sdkVersion: string;
        externalIds?: {
            type: string;
            id: string;
        }[] | undefined;
        hashedEmail?: string | undefined;
    };
    meta: {
        deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
        processingMs: number;
        queuedPreConsent: boolean;
    };
}>;
export type TrackEnvelope = z.infer<typeof TrackEnvelopeSchema>;
export declare const CollectBatchRequestSchema: z.ZodObject<{
    sentAt: z.ZodString;
    batch: z.ZodArray<z.ZodObject<{
        eventId: z.ZodString;
        type: z.ZodEnum<["track", "page", "identify"]>;
        event: z.ZodString;
        brandId: z.ZodEnum<["redbubble", "teepublic"]>;
        timestamp: z.ZodString;
        clientTimestampMs: z.ZodNumber;
        anonymousId: z.ZodNullable<z.ZodString>;
        userId: z.ZodNullable<z.ZodString>;
        properties: z.ZodRecord<z.ZodString, z.ZodUnknown>;
        context: z.ZodObject<{
            page: z.ZodObject<{
                path: z.ZodString;
                url: z.ZodString;
                title: z.ZodString;
                renderMode: z.ZodEnum<["ssr", "spa"]>;
            }, "strip", z.ZodTypeAny, {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            }, {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            }>;
            clickIds: z.ZodObject<{
                fbclid: z.ZodOptional<z.ZodString>;
                gclid: z.ZodOptional<z.ZodString>;
                ttclid: z.ZodOptional<z.ZodString>;
                fbc: z.ZodOptional<z.ZodString>;
                fbp: z.ZodOptional<z.ZodString>;
                utmSource: z.ZodOptional<z.ZodString>;
                utmMedium: z.ZodOptional<z.ZodString>;
                utmCampaign: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            }, {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            }>;
            consent: z.ZodObject<{
                status: z.ZodEnum<["pending", "resolved"]>;
                mode: z.ZodEnum<["basic", "advanced"]>;
                analytics: z.ZodBoolean;
                marketing: z.ZodBoolean;
                gpcApplied: z.ZodBoolean;
                gcmV2: z.ZodObject<{
                    analytics_storage: z.ZodEnum<["granted", "denied"]>;
                    ad_storage: z.ZodEnum<["granted", "denied"]>;
                    ad_user_data: z.ZodEnum<["granted", "denied"]>;
                    ad_personalization: z.ZodEnum<["granted", "denied"]>;
                }, "strip", z.ZodTypeAny, {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                }, {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                }>;
                updatedAt: z.ZodOptional<z.ZodString>;
            }, "strip", z.ZodTypeAny, {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            }, {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            }>;
            externalIds: z.ZodOptional<z.ZodArray<z.ZodObject<{
                type: z.ZodString;
                id: z.ZodString;
            }, "strip", z.ZodTypeAny, {
                type: string;
                id: string;
            }, {
                type: string;
                id: string;
            }>, "many">>;
            hashedEmail: z.ZodOptional<z.ZodString>;
            rudderWriteKey: z.ZodString;
            sdkVersion: z.ZodString;
        }, "strip", z.ZodTypeAny, {
            page: {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            };
            clickIds: {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            };
            consent: {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            };
            rudderWriteKey: string;
            sdkVersion: string;
            externalIds?: {
                type: string;
                id: string;
            }[] | undefined;
            hashedEmail?: string | undefined;
        }, {
            page: {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            };
            clickIds: {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            };
            consent: {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            };
            rudderWriteKey: string;
            sdkVersion: string;
            externalIds?: {
                type: string;
                id: string;
            }[] | undefined;
            hashedEmail?: string | undefined;
        }>;
        meta: z.ZodObject<{
            deliveryMode: z.ZodEnum<["batch", "keepalive", "sendBeacon", "cookieless_ping"]>;
            processingMs: z.ZodNumber;
            queuedPreConsent: z.ZodBoolean;
        }, "strip", z.ZodTypeAny, {
            deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
            processingMs: number;
            queuedPreConsent: boolean;
        }, {
            deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
            processingMs: number;
            queuedPreConsent: boolean;
        }>;
    }, "strip", z.ZodTypeAny, {
        type: "track" | "page" | "identify";
        eventId: string;
        event: string;
        brandId: "redbubble" | "teepublic";
        timestamp: string;
        clientTimestampMs: number;
        anonymousId: string | null;
        userId: string | null;
        properties: Record<string, unknown>;
        context: {
            page: {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            };
            clickIds: {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            };
            consent: {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            };
            rudderWriteKey: string;
            sdkVersion: string;
            externalIds?: {
                type: string;
                id: string;
            }[] | undefined;
            hashedEmail?: string | undefined;
        };
        meta: {
            deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
            processingMs: number;
            queuedPreConsent: boolean;
        };
    }, {
        type: "track" | "page" | "identify";
        eventId: string;
        event: string;
        brandId: "redbubble" | "teepublic";
        timestamp: string;
        clientTimestampMs: number;
        anonymousId: string | null;
        userId: string | null;
        properties: Record<string, unknown>;
        context: {
            page: {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            };
            clickIds: {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            };
            consent: {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            };
            rudderWriteKey: string;
            sdkVersion: string;
            externalIds?: {
                type: string;
                id: string;
            }[] | undefined;
            hashedEmail?: string | undefined;
        };
        meta: {
            deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
            processingMs: number;
            queuedPreConsent: boolean;
        };
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    batch: {
        type: "track" | "page" | "identify";
        eventId: string;
        event: string;
        brandId: "redbubble" | "teepublic";
        timestamp: string;
        clientTimestampMs: number;
        anonymousId: string | null;
        userId: string | null;
        properties: Record<string, unknown>;
        context: {
            page: {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            };
            clickIds: {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            };
            consent: {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            };
            rudderWriteKey: string;
            sdkVersion: string;
            externalIds?: {
                type: string;
                id: string;
            }[] | undefined;
            hashedEmail?: string | undefined;
        };
        meta: {
            deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
            processingMs: number;
            queuedPreConsent: boolean;
        };
    }[];
    sentAt: string;
}, {
    batch: {
        type: "track" | "page" | "identify";
        eventId: string;
        event: string;
        brandId: "redbubble" | "teepublic";
        timestamp: string;
        clientTimestampMs: number;
        anonymousId: string | null;
        userId: string | null;
        properties: Record<string, unknown>;
        context: {
            page: {
                path: string;
                title: string;
                renderMode: "ssr" | "spa";
                url: string;
            };
            clickIds: {
                fbclid?: string | undefined;
                gclid?: string | undefined;
                ttclid?: string | undefined;
                fbc?: string | undefined;
                fbp?: string | undefined;
                utmSource?: string | undefined;
                utmMedium?: string | undefined;
                utmCampaign?: string | undefined;
            };
            consent: {
                status: "pending" | "resolved";
                mode: "basic" | "advanced";
                analytics: boolean;
                marketing: boolean;
                gpcApplied: boolean;
                gcmV2: {
                    analytics_storage: "granted" | "denied";
                    ad_storage: "granted" | "denied";
                    ad_user_data: "granted" | "denied";
                    ad_personalization: "granted" | "denied";
                };
                updatedAt?: string | undefined;
            };
            rudderWriteKey: string;
            sdkVersion: string;
            externalIds?: {
                type: string;
                id: string;
            }[] | undefined;
            hashedEmail?: string | undefined;
        };
        meta: {
            deliveryMode: "batch" | "keepalive" | "sendBeacon" | "cookieless_ping";
            processingMs: number;
            queuedPreConsent: boolean;
        };
    }[];
    sentAt: string;
}>;
export type CollectBatchRequest = z.infer<typeof CollectBatchRequestSchema>;
/**
 * Validates an event payload at runtime against its canonical Zod schema.
 */
export declare function validateEventPayload<K extends TelemetryEventName>(event: K, payload: TelemetryEventMap[K]): ValidatedEventMap[K];
//# sourceMappingURL=schemas.d.ts.map