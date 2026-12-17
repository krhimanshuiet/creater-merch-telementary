import type { SafeStorage } from './storage';
export interface ExternalId {
    type: string;
    id: string;
}
export declare function normalizeEmailForHash(email: string): string;
/**
 * Hashes normalized PII with SHA-256 hex using Web Crypto API.
 */
export declare function sha256Hex(raw: string): Promise<string>;
export declare class IdentityManager {
    private readonly storage;
    private readonly idPlusPartnerId;
    private readonly cookieDomain?;
    private memoryAnonymousId;
    private userId;
    private traits;
    private hashedEmail;
    private externalIds;
    constructor(storage: SafeStorage, idPlusPartnerId: string, cookieDomain?: string | undefined);
    private generateUuid;
    getAnonymousId(allowPersistence: boolean): string | null;
    peekMemoryAnonymousId(): string;
    getUserId(): string | null;
    getTraits(): Record<string, unknown>;
    getHashedEmail(): string | undefined;
    getExternalIds(): ExternalId[];
    identify(userId: string, traits?: Record<string, unknown>, rawEmail?: string): Promise<void>;
    alias(newUserId: string): {
        previousId: string;
        userId: string;
    };
    private upsertExternalId;
    clearPersistedIdentity(): void;
    resetAll(): void;
}
//# sourceMappingURL=identity.d.ts.map