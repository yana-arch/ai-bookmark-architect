import type { 
    Bookmark, 
    AIProfile, 
    ApiConfig, 
    PromptModifiers, 
    ProcessingResult,
    CategorizedBookmark,
    Folder,
    UserCorrection
} from '@/types';
import { WorkerManager, type WorkerMessage, type WorkerBatchData } from './processing/workerManager';

export type AIJobType = 'categorize' | 'extract_tags' | 'map_folders';

export interface AIJobProgress {
    total: number;
    processed: number;
    currentBatch: number;
    totalBatches: number;
    status: string;
}

export interface AIJobConfig {
    type: AIJobType;
    bookmarks: Bookmark[];
    options: {
        batchSize: number;
        profile: AIProfile;
        apiConfigs: ApiConfig[];
        modifiers?: PromptModifiers;
        currentTree?: Folder[];
        customInstructions?: string;
        systemPrompt?: string;
        maxRetries?: number;
        processingMode?: 'parallel' | 'sequential';
        tagCount?: number;
        tagLanguage?: string;
        userHistory?: UserCorrection[];
        uniqueTags?: string[];
    };
    onProgress?: (progress: AIJobProgress) => void;
    onLog?: (msg: string) => void;
}

/**
 * AI Orchestrator: Deep Interface for AI processing.
 * Hides batching, workers, retries, and repairs.
 */
export interface IAIOrchestrator {
    /**
     * Executes an AI job and returns the results.
     * Leverage: Handles the entire lifecycle from batching to repair.
     */
    execute<T = CategorizedBookmark | string>(job: AIJobConfig): Promise<ProcessingResult<T>>;
    
    /**
     * Cancels active jobs gracefully.
     */
    cancel(): void;

    /**
     * Terminates any active jobs and cleans up resources immediately.
     */
    terminate(): void;
}

export class AIOrchestrator implements IAIOrchestrator {
    private workerManager: WorkerManager;
    private activeManagers: Set<WorkerManager> = new Set();

    constructor() {
        this.workerManager = new WorkerManager((msg) => this.handleWorkerMessage(msg));
    }

    private handleWorkerMessage(_message: WorkerMessage) {
        // Shared fallback message handler
    }

    cancel(): void {
        this.activeManagers.forEach(mgr => mgr.cancelAll());
    }

    terminate(): void {
        this.activeManagers.forEach(mgr => mgr.terminateAll());
        this.activeManagers.clear();
        this.workerManager.terminateAll();
    }

    async execute<T = CategorizedBookmark | string>(job: AIJobConfig): Promise<ProcessingResult<T>> {
        const { type, bookmarks, options, onProgress, onLog } = job;
        
        if (type !== 'map_folders' && bookmarks.length === 0) {
            return {
                data: [],
                usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 }
            };
        }

        const isMapFolders = type === 'map_folders';
        const total = isMapFolders ? (options.uniqueTags?.length || 0) : bookmarks.length;
        const batchSize = isMapFolders ? 1 : Math.max(1, options.batchSize);
        const totalBatches = isMapFolders ? 1 : Math.ceil(bookmarks.length / batchSize);
        
        let processed = 0;
        let allResults: T[] = [];
        const totalUsage = { promptTokens: 0, completionTokens: 0, totalTokens: 0 };

        const systemPrompt = options.systemPrompt || options.profile.systemInstruction || '';
        const userInstructionBlock = options.customInstructions || '';

        onLog?.(`Starting ${type} job for ${total} items in ${totalBatches} batches.`);

        const maxConcurrent = options.processingMode === 'sequential' 
            ? 1 
            : WorkerManager.getMaxWorkers();

        const batches: Bookmark[][] = [];
        if (isMapFolders) {
            batches.push([]);
        } else {
            for (let i = 0; i < bookmarks.length; i += batchSize) {
                batches.push(bookmarks.slice(i, i + batchSize));
            }
        }

        return new Promise((resolve, reject) => {
            let batchIndex = 0;
            let completedBatches = 0;
            let isSettled = false;

            const localManager = new WorkerManager((message: WorkerMessage) => {
                if (isSettled) return;

                if (message.type === 'batch_result') {
                    const results = (message.data || []) as T[];
                    allResults = [...allResults, ...results];
                    
                    if (message.usage) {
                        totalUsage.promptTokens += message.usage.promptTokens;
                        totalUsage.completionTokens += message.usage.completionTokens;
                        totalUsage.totalTokens += message.usage.totalTokens;
                    }

                    completedBatches++;
                    const batchItemsCount = isMapFolders 
                        ? total 
                        : (batches[message.batchIndex!] ? batches[message.batchIndex!].length : 0);
                    processed += batchItemsCount;
                    
                    onProgress?.({
                        total,
                        processed,
                        currentBatch: message.batchIndex! + 1,
                        totalBatches,
                        status: `Processed batch ${message.batchIndex! + 1}/${totalBatches}`
                    });

                    if (completedBatches >= totalBatches) {
                        isSettled = true;
                        cleanup();
                        resolve({ data: allResults, usage: totalUsage });
                    } else {
                        dispatchNext();
                    }
                } else if (message.type === 'batch_error') {
                    isSettled = true;
                    onLog?.(`Error in batch ${message.batchIndex}: ${message.error}`);
                    cleanup();
                    const err: any = new Error(message.error || 'AI Batch Processing Failed');
                    err.partialResults = allResults;
                    err.usage = totalUsage;
                    reject(err);
                } else if (message.type === 'log' && message.log) {
                    onLog?.(message.log.message);
                }
            });

            this.activeManagers.add(localManager);

            const cleanup = () => {
                localManager.terminateAll();
                this.activeManagers.delete(localManager);
            };

            const dispatchNext = () => {
                if (isSettled) return;
                while (localManager.getWorkerCount() < maxConcurrent && batchIndex < totalBatches) {
                    const currentBatchIndex = batchIndex++;
                    const worker = localManager.createWorker();
                    
                    const workerData: WorkerBatchData = {
                        batch: batches[currentBatchIndex] || [],
                        batchIndex: currentBatchIndex,
                        systemPrompt,
                        userInstructionBlock,
                        apiConfigs: options.apiConfigs,
                        maxRetries: options.maxRetries ?? 3,
                        currentTree: options.currentTree,
                        taskType: this.mapJobTypeToTaskType(type),
                        activeProfile: options.profile,
                        promptModifiers: options.modifiers,
                        uniqueTags: options.uniqueTags || [],
                        tagCount: options.tagCount,
                        tagLanguage: options.tagLanguage,
                        userHistory: options.userHistory
                    };

                    localManager.dispatchBatch(worker, workerData);
                }
            };

            dispatchNext();
        });
    }

    private mapJobTypeToTaskType(type: AIJobType): 'categorize' | 'extract_tags' | 'map_tags_to_tree' {
        switch (type) {
            case 'categorize': return 'categorize';
            case 'extract_tags': return 'extract_tags';
            case 'map_folders': return 'map_tags_to_tree';
            default: return 'categorize';
        }
    }
}
