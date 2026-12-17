export interface CookieWriteOptions {
    maxAgeSeconds?: number;
    path?: string;
    domain?: string;
    sameSite?: 'Lax' | 'Strict' | 'None';
    secure?: boolean;
}
/**
 * Resilient storage & cookie helper that fails over cleanly to an in-memory map
 * when browser storage is blocked (e.g., Safari Private Mode, full quota, or SSR).
 */
export declare class SafeStorage {
    private memoryStore;
    private memoryCookies;
    getItem(key: string): string | null;
    setItem(key: string, value: string): boolean;
    removeItem(key: string): void;
    getCookie(name: string): string | null;
    setCookie(name: string, value: string, options?: CookieWriteOptions): void;
    deleteCookie(name: string, options?: Pick<CookieWriteOptions, 'path' | 'domain'>): void;
    listClientCookies(): Record<string, string>;
}
//# sourceMappingURL=storage.d.ts.map