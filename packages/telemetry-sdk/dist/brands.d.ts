import type { BrandId, Currency } from './schemas';
export interface BrandConfig {
    brandId: BrandId;
    displayName: string;
    renderStrategyLabel: string;
    defaultCurrency: Currency;
    collectorEndpoint: string;
    rudderWriteKey: string;
    idPlusPartnerId: string;
    cookieDomain?: string;
}
export declare const BRAND_CONFIGS: Record<BrandId, BrandConfig>;
export declare function getBrandConfig(brandId: BrandId): BrandConfig;
//# sourceMappingURL=brands.d.ts.map