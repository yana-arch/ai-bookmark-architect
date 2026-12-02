import { describe, it, expect, vi, beforeEach } from 'vitest';
import { AIOrchestrator } from '@/src/services/aiOrchestrator';

// Mock Worker
class MockWorker {
    listeners: Record<string, ((e: any) => void)[]> = {};
    postMessage = vi.fn((msg: any) => {
        if (msg.type === 'process_batch') {
            // Automatically simulate successful response on next tick
            setTimeout(() => {
                const batchIndex = msg.data.batchIndex;
                if (msg.data.taskType === 'extract_tags') {
                    this.dispatchEvent({
                        type: 'message',
                        data: {
                            type: 'batch_result',
                            batchIndex,
                            data: msg.data.batch.map((b: any) => ({ url: b.url, tags: ['tag1', 'tag2'] })),
                            usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 }
                        }
                    });
                } else if (msg.data.taskType === 'map_tags_to_tree') {
                    this.dispatchEvent({
                        type: 'message',
                        data: {
                            type: 'batch_result',
                            batchIndex,
                            data: [{ name: 'Tech', mappedTags: ['tag1', 'tag2'], children: [] }],
                            usage: { promptTokens: 20, completionTokens: 10, totalTokens: 30 }
                        }
                    });
                } else {
                    this.dispatchEvent({
                        type: 'message',
                        data: {
                            type: 'batch_result',
                            batchIndex,
                            data: msg.data.batch.map((b: any) => ({ ...b, path: ['Tech'], tags: ['tag1'] })),
                            usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 }
                        }
                    });
                }
            }, 5);
        }
    });
    terminate = vi.fn();

    addEventListener(type: string, listener: (e: any) => void) {
        if (!this.listeners[type]) this.listeners[type] = [];
        this.listeners[type].push(listener);
    }

    removeEventListener(type: string, listener: (e: any) => void) {
        if (!this.listeners[type]) return;
        this.listeners[type] = this.listeners[type].filter(l => l !== listener);
    }

    dispatchEvent(event: any) {
        if (this.listeners[event.type]) {
            this.listeners[event.type].forEach(l => l(event));
        }
    }
}

global.Worker = MockWorker as any;
global.URL = vi.fn().mockImplementation((path, base) => ({
    href: `${base || ''}${path}`,
    toString() { return this.href; }
})) as any;

describe('AIOrchestrator', () => {
    let orchestrator: AIOrchestrator;

    const mockProfile: any = {
        id: 'p1',
        name: 'Test Profile',
        systemInstruction: 'You are a bookmark organizer'
    };

    const mockApiConfigs: any[] = [
        { id: 'k1', provider: 'gemini', apiKey: 'test-key', status: 'active' }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
        orchestrator = new AIOrchestrator();
    });

    it('should immediately resolve when bookmarks list is empty for categorize', async () => {
        const result = await orchestrator.execute({
            type: 'categorize',
            bookmarks: [],
            options: {
                batchSize: 5,
                profile: mockProfile,
                apiConfigs: mockApiConfigs
            }
        });

        expect(result.data).toEqual([]);
        expect(result.usage.totalTokens).toBe(0);
    });

    it('should process more than 6 batches without deadlocking', async () => {
        // Create 10 bookmarks with batchSize = 1 -> 10 batches (exceeds max concurrent of 6)
        const bookmarks: any[] = Array.from({ length: 10 }, (_, i) => ({
            id: `bm-${i}`,
            title: `Bookmark ${i}`,
            url: `https://example.com/${i}`
        }));

        const result = await orchestrator.execute({
            type: 'categorize',
            bookmarks,
            options: {
                batchSize: 1,
                profile: mockProfile,
                apiConfigs: mockApiConfigs
            }
        });

        expect(result.data).toHaveLength(10);
        expect(result.usage.totalTokens).toBe(150);
    });

    it('should handle sequential processing mode', async () => {
        const bookmarks: any[] = Array.from({ length: 3 }, (_, i) => ({
            id: `bm-${i}`,
            title: `Bookmark ${i}`,
            url: `https://example.com/${i}`
        }));

        const result = await orchestrator.execute({
            type: 'categorize',
            bookmarks,
            options: {
                batchSize: 1,
                profile: mockProfile,
                apiConfigs: mockApiConfigs,
                processingMode: 'sequential'
            }
        });

        expect(result.data).toHaveLength(3);
    });

    it('should execute map_folders job type', async () => {
        const result = await orchestrator.execute({
            type: 'map_folders',
            bookmarks: [],
            options: {
                batchSize: 1,
                profile: mockProfile,
                apiConfigs: mockApiConfigs,
                uniqueTags: ['tag1', 'tag2']
            }
        });

        expect(result.data).toHaveLength(1);
        expect((result.data[0] as any).name).toBe('Tech');
        expect(result.usage.totalTokens).toBe(30);
    });
});
