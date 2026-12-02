import {
    logStore,
    backupMetadataStore,
    oauthTokenStore,
    dbConnectionStore,
    clearAllData,
    clearLibraryData,
    saveAnalyticsData,
    getAnalyticsData,
} from '../local';
import type { DetailedLog, BackupMetadata, OAuthToken, DbConnection, AnalyticsData } from '@/types';

/**
 * SystemRepository: Deep module for operational metadata and system actions.
 * Leverage: Handles logging, backups, and destructive actions safely.
 */
export class SystemRepository {
    // Logging
    async addLog(log: DetailedLog): Promise<void> {
        await logStore.add(log);
    }

    async getLogs(): Promise<DetailedLog[]> {
        return logStore.getAll();
    }

    async clearLogs(): Promise<void> {
        await logStore.clear();
    }

    // Backups
    async getBackups(): Promise<BackupMetadata[]> {
        return backupMetadataStore.getAll();
    }

    async saveBackup(backup: BackupMetadata): Promise<void> {
        await backupMetadataStore.put(backup);
    }

    // Auth & Connections
    async getOAuthTokens(): Promise<OAuthToken[]> {
        return oauthTokenStore.getAll();
    }

    async getDbConnections(): Promise<DbConnection[]> {
        return dbConnectionStore.getAll();
    }

    async getDbConnection(id: string): Promise<DbConnection | undefined> {
        return dbConnectionStore.get(id);
    }

    async saveDbConnection(connection: DbConnection): Promise<void> {
        await dbConnectionStore.put(connection);
    }

    async deleteDbConnection(id: string): Promise<void> {
        await dbConnectionStore.delete(id);
    }

    async saveAnalytics(analytics: AnalyticsData): Promise<void> {
        await saveAnalyticsData(analytics);
    }

    async getAnalytics(): Promise<AnalyticsData | undefined> {
        return getAnalyticsData();
    }

    /**
     * Clears only bookmarks, folders, and corrections while preserving user configs, API keys, AI profiles, and templates.
     */
    async clearLibrary(): Promise<void> {
        await clearLibraryData();
    }

    /**
     * Wipes all user data while preserving system configuration if needed.
     * Leverage: Centralizes the "Panic Button" logic.
     */
    async factoryReset(): Promise<void> {
        await clearAllData();
    }
}

export const systemRepo = new SystemRepository();
