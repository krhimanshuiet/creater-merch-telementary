export const BRAND_CONFIGS = {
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
export function getBrandConfig(brandId) {
    return BRAND_CONFIGS[brandId];
}
//# sourceMappingURL=brands.js.map