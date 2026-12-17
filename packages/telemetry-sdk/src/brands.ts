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

export const BRAND_CONFIGS: Record<BrandId, BrandConfig> = {
  redbubble: {
    brandId: 'redbubble',
    displayName: 'Redbubble (Sim)',
    renderStrategyLabel: 'SSR Hydration + 1P Proxy',
    defaultCurrency: 'USD',
    collectorEndpoint: '/api/collect',
    rudderWriteKey: 'rb_write_key_prod_sim',
    idPlusPartnerId: 'idplus_rb_901',
  },
  teepublic: {
    brandId: 'teepublic',
    displayName: 'TeePublic (Sim)',
    renderStrategyLabel: 'SPA Router + Cloud CAPI',
    defaultCurrency: 'USD',
    collectorEndpoint: '/api/collect',
    rudderWriteKey: 'tp_write_key_prod_sim',
    idPlusPartnerId: 'idplus_tp_402',
  },
};

export function getBrandConfig(brandId: BrandId): BrandConfig {
  return BRAND_CONFIGS[brandId];
}
