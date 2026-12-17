const ANON_ID_COOKIE = '_cm_anon_id';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;
export function normalizeEmailForHash(email) {
    return email.trim().toLowerCase();
}
/**
 * Hashes normalized PII with SHA-256 hex using Web Crypto API.
 */
export async function sha256Hex(raw) {
    const normalized = raw.trim().toLowerCase();
    if (typeof crypto !== 'undefined' && crypto.subtle) {
        const encoded = new TextEncoder().encode(normalized);
        const digest = await crypto.subtle.digest('SHA-256', encoded);
        return Array.from(new Uint8Array(digest))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
    }
    // Deterministic lightweight fallback only if crypto.subtle is absent in non-secure test contexts.
    let hash = 2166136261;
    for (let i = 0; i < normalized.length; i++) {
        hash ^= normalized.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return `fnv1a_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}
export class IdentityManager {
    storage;
    idPlusPartnerId;
    cookieDomain;
    memoryAnonymousId;
    userId = null;
    traits = {};
    hashedEmail;
    externalIds = [];
    constructor(storage, idPlusPartnerId, cookieDomain) {
        this.storage = storage;
        this.idPlusPartnerId = idPlusPartnerId;
        this.cookieDomain = cookieDomain;
        const existing = this.storage.getCookie(ANON_ID_COOKIE);
        this.memoryAnonymousId = existing ?? this.generateUuid();
    }
    generateUuid() {
        if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
            return crypto.randomUUID();
        }
        return `anon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    }
    getAnonymousId(allowPersistence) {
        if (!allowPersistence) {
            return null;
        }
        const persisted = this.storage.getCookie(ANON_ID_COOKIE);
        if (persisted) {
            this.memoryAnonymousId = persisted;
            return persisted;
        }
        this.storage.setCookie(ANON_ID_COOKIE, this.memoryAnonymousId, {
            maxAgeSeconds: ONE_YEAR_SECONDS,
            domain: this.cookieDomain,
            sameSite: 'Lax',
        });
        return this.memoryAnonymousId;
    }
    peekMemoryAnonymousId() {
        return this.memoryAnonymousId;
    }
    getUserId() {
        return this.userId;
    }
    getTraits() {
        return { ...this.traits };
    }
    getHashedEmail() {
        return this.hashedEmail;
    }
    getExternalIds() {
        return [...this.externalIds];
    }
    async identify(userId, traits = {}, rawEmail) {
        this.userId = userId;
        this.traits = { ...this.traits, ...traits };
        if (rawEmail && rawEmail.trim().length > 0) {
            this.hashedEmail = await sha256Hex(normalizeEmailForHash(rawEmail));
            this.upsertExternalId('idplus_email_sha256', this.hashedEmail);
        }
        this.upsertExternalId(this.idPlusPartnerId, `idp_${userId}_${this.memoryAnonymousId.slice(0, 8)}`);
    }
    alias(newUserId) {
        const previousId = this.userId ?? this.memoryAnonymousId;
        this.userId = newUserId;
        this.upsertExternalId(this.idPlusPartnerId, `idp_${newUserId}_${this.memoryAnonymousId.slice(0, 8)}`);
        return { previousId, userId: newUserId };
    }
    upsertExternalId(type, id) {
        const idx = this.externalIds.findIndex((item) => item.type === type);
        if (idx >= 0) {
            this.externalIds[idx] = { type, id };
        }
        else {
            this.externalIds.push({ type, id });
        }
    }
    clearPersistedIdentity() {
        this.storage.deleteCookie(ANON_ID_COOKIE, { domain: this.cookieDomain });
    }
    resetAll() {
        this.clearPersistedIdentity();
        this.memoryAnonymousId = this.generateUuid();
        this.userId = null;
        this.traits = {};
        this.hashedEmail = undefined;
        this.externalIds = [];
    }
}
//# sourceMappingURL=identity.js.map