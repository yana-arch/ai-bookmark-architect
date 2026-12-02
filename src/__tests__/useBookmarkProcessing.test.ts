import { renderHook, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { useBookmarkProcessing } from '@/src/hooks/useBookmarkProcessing';

vi.mock('../services/processing/workerManager', () => ({
    WorkerManager: vi.fn().mockImplementation(() => ({
        terminateAll: vi.fn(),
        createWorker: vi.fn(),
        removeWorker: vi.fn(),
        dispatchBatch: vi.fn(),
        getWorkerCount: vi.fn().mockReturnValue(0),
        getActiveBatchCount: vi.fn().mockReturnValue(0)
    }))
}));

vi.mock('../services/aiOrchestrator', () => ({
    AIOrchestrator: vi.fn().mockImplementation(() => ({
        execute: vi.fn().mockResolvedValue({
            data: [],
            usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
        }),
        cancel: vi.fn(),
        terminate: vi.fn()
    }))
}));

describe('useBookmarkProcessing hook', () => {
    const mockProps: any = {
        bookmarks: [],
        folders: [],
        apiConfigs: [{ id: 'k1', status: 'active' }],
        batchSize: 10,
        maxRetries: 3,
        processingMode: 'parallel',
        tagDrivenMode: false,
        tagCount: 3,
        tagLanguage: 'vi',
        promptModifiers: {},
        systemPrompt: 'sys',
        customInstructions: '',
        onFoldersUpdate: vi.fn(),
        onNotificationsAdd: vi.fn(),
        onProcessingComplete: vi.fn(),
        autoCleanupEmptyFolders: false,
        activeProfile: { id: 'p1', name: 'Default', systemInstruction: 'Test' },
        userHistory: []
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should initialize with default state', () => {
        const { result } = renderHook(() => useBookmarkProcessing(mockProps));
        expect(result.current.isProcessing).toBe(false);
        expect(result.current.progress.current).toBe(0);
        expect(result.current.logs).toHaveLength(0);
    });

    it('should reset state correctly', () => {
        const { result } = renderHook(() => useBookmarkProcessing(mockProps));
        
        act(() => {
            result.current.resetProcessingState();
        });

        expect(result.current.isProcessing).toBe(false);
        expect(result.current.progress.current).toBe(0);
    });
});
