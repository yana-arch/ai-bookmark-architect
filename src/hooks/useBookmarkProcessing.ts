import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { getFullTreeContext } from '@/src/utils/promptUtils';
import { arrayToTree, removeEmptyFolders, distributeBookmarksByTagSchema } from '@/src/utils/treeUtils';
import type { TagFolderSchema } from '@/src/utils/aiUtils';
import { perfMonitor } from '@/src/performance';
import { systemRepo } from '@/src/db/repositories/system';
import { AIOrchestrator } from '@/src/services/aiOrchestrator';
import type { Bookmark, Folder, CategorizedBookmark, ApiConfig, DetailedLog, AIProfile, UserCorrection, PromptModifiers } from '@/types';

interface UseBookmarkProcessingProps {
    bookmarks: Bookmark[];
    folders: (Folder | Bookmark)[];
    apiConfigs: ApiConfig[];
    batchSize: number;
    maxRetries: number;
    processingMode: 'parallel' | 'sequential';
    tagDrivenMode: boolean;
    tagCount: number;
    tagLanguage: string;
    promptModifiers: PromptModifiers;
    systemPrompt: string;
    customInstructions: string;
    onFoldersUpdate: (folders: (Folder | Bookmark)[]) => void;
    onNotificationsAdd: (notification: { id: string, message: string, type: 'info' | 'error' | 'success' | 'warning' }) => void;
    onProcessingComplete?: (hasError: boolean) => void;
    autoCleanupEmptyFolders?: boolean;
    activeProfile: AIProfile | null;
    userHistory: UserCorrection[];
}

export const useBookmarkProcessing = ({
    bookmarks,
    folders,
    apiConfigs,
    batchSize,
    maxRetries,
    processingMode,
    tagDrivenMode,
    tagCount,
    tagLanguage,
    promptModifiers,
    systemPrompt,
    customInstructions,
    onFoldersUpdate,
    onNotificationsAdd,
    onProcessingComplete,
    autoCleanupEmptyFolders = false,
    activeProfile,
    userHistory = []
}: UseBookmarkProcessingProps) => {
    const [isProcessing, setIsProcessing] = useState(false);
    const [progress, setProgress] = useState({ current: 0, total: 0 });
    const [logs, setLogs] = useState<string[]>([]);
    const [detailedLogs, setDetailedLogs] = useState<DetailedLog[]>([]);
    const [errorDetails, setErrorDetails] = useState<string | null>(null);
    const [processedBookmarks, setProcessedBookmarks] = useState<CategorizedBookmark[]>([]);
    const processedBookmarksRef = useRef<CategorizedBookmark[]>([]);

    const setProcessedBookmarksWithRef = useCallback((updater: CategorizedBookmark[] | ((prev: CategorizedBookmark[]) => CategorizedBookmark[])) => {
        setProcessedBookmarks(prev => {
            const next = typeof updater === 'function' ? updater(prev) : updater;
            processedBookmarksRef.current = next;
            return next;
        });
    }, []);

    const [sessionTokenUsage, setSessionTokenUsage] = useState({ promptTokens: 0, completionTokens: 0, totalTokens: 0 });

    const stopProcessingRef = useRef(false);
    const updateTimerRef = useRef<NodeJS.Timeout | null>(null);
    const sourceBookmarksRef = useRef<Bookmark[]>([]);
    
    const orchestrator = useMemo(() => new AIOrchestrator(), []);

    const latestBookmarksRef = useRef<Bookmark[]>(bookmarks);
    const latestFoldersRef = useRef<(Folder | Bookmark)[]>(folders);
    const latestApiConfigsRef = useRef<ApiConfig[]>(apiConfigs);
    const latestUserHistoryRef = useRef<UserCorrection[]>(userHistory);

    useEffect(() => { latestBookmarksRef.current = bookmarks; }, [bookmarks]);
    useEffect(() => { latestFoldersRef.current = folders; }, [folders]);
    useEffect(() => { latestApiConfigsRef.current = apiConfigs; }, [apiConfigs]);
    useEffect(() => { latestUserHistoryRef.current = userHistory; }, [userHistory]);

    // Cleanup orchestrator on unmount
    useEffect(() => {
        return () => orchestrator.terminate();
    }, [orchestrator]);

    const addDetailedLog = useCallback(async (type: DetailedLog['type'], title: string, content: string | object, usage?: DetailedLog['usage']) => {
        const newLog: DetailedLog = {
            id: `log-${Date.now()}-${Math.random()}`,
            timestamp: new Date().toLocaleTimeString('en-GB'),
            type,
            title,
            content,
            usage
        };
        setDetailedLogs(prev => [...prev, newLog]);
        try {
            await systemRepo.addLog(newLog);
        } catch (e) {
            console.error('Failed to save log', e);
        }

        if (type === 'error' || type === 'success' || (type === 'info' && (title.includes('Hoàn tất') || title.toLowerCase().includes('complete')))) {
            onNotificationsAdd({
                id: newLog.id,
                message: `${newLog.title}: ${typeof newLog.content === 'string' ? newLog.content.substring(0, 100) : ''}...`,
                type: newLog.type === 'error' ? 'error' : 'success'
            });
        }
    }, [onNotificationsAdd]);

    const updateFolderTree = useCallback((allNewResults: CategorizedBookmark[], cleanup: boolean = false, immediate: boolean = false) => {
        if (updateTimerRef.current) {
            clearTimeout(updateTimerRef.current);
            updateTimerRef.current = null;
        }

        const runUpdate = () => {
            const categorizedMap = new Map<string, CategorizedBookmark>(
                [...processedBookmarksRef.current, ...allNewResults].map(cb => [cb.url, cb])
            );

            const currentValidUrls = new Set(latestBookmarksRef.current.map(bm => bm.url));
            const validSourceBookmarks = sourceBookmarksRef.current.filter(bm => currentValidUrls.has(bm.url));

            const finalFolders = arrayToTree(
                validSourceBookmarks.map(bm => {
                    const categorized = categorizedMap.get(bm.url);
                    return {
                        ...bm,
                        path: categorized ? categorized.path : (bm.path || []),
                        tags: categorized ? categorized.tags : (bm.tags || [])
                    };
                }),
                latestFoldersRef.current
            );

            onFoldersUpdate(cleanup ? removeEmptyFolders(finalFolders) : finalFolders);
        };

        if (immediate) runUpdate();
        else updateTimerRef.current = setTimeout(runUpdate, 2000);
    }, [onFoldersUpdate]);

    const startProcessing = useCallback(async (
        initialProcessed: CategorizedBookmark[],
        currentFolders: (Folder | Bookmark)[],
        overrideBookmarks?: Bookmark[]
    ) => {
        const availableKeys = latestApiConfigsRef.current.filter(c => c.status === 'active');
        if (availableKeys.length === 0 || !activeProfile) {
            const errorMsg = 'No active AI provider configured or invalid AI profile. Please activate an API key in Settings.';
            setErrorDetails(errorMsg);
            addDetailedLog('error', 'Configuration Error', errorMsg);
            onNotificationsAdd({
                id: `err-${Date.now()}`,
                message: errorMsg,
                type: 'error'
            });
            if (onProcessingComplete) onProcessingComplete(true);
            return false;
        }

        const sourceBookmarks = overrideBookmarks || latestBookmarksRef.current;
        sourceBookmarksRef.current = sourceBookmarks;
        
        return await perfMonitor.timeAsyncFunction('start_processing', async () => {
            stopProcessingRef.current = false;
            setIsProcessing(true);
            setProcessedBookmarksWithRef([...initialProcessed]);

            const currentProcessed = [...initialProcessed];
            const processedUrls = new Set(currentProcessed.map(b => b.url));
            const bookmarksToProcess = sourceBookmarks.filter(bm => !processedUrls.has(bm.url));

            const combinedSystemPrompt = [activeProfile.systemInstruction, systemPrompt].filter(Boolean).join('\n\n');

            try {
                if (tagDrivenMode) {
                    // Tag-Driven 2-Phase Mode
                    const bookmarksWithExistingTags = bookmarksToProcess.filter(bm => bm.tags && bm.tags.length > 0);
                    const bookmarksNeedingTagging = bookmarksToProcess.filter(bm => !bm.tags || bm.tags.length === 0);
                    let allTaggedBookmarks: Bookmark[] = [...bookmarksWithExistingTags];

                    if (bookmarksNeedingTagging.length > 0) {
                        setLogs(prev => [...prev, `[Phase 1] Extracting tags for ${bookmarksNeedingTagging.length} bookmarks...`]);
                        const tagResult = await orchestrator.execute<{ url: string; tags: string[] }>({
                            type: 'extract_tags',
                            bookmarks: bookmarksNeedingTagging,
                            options: {
                                batchSize,
                                profile: activeProfile,
                                apiConfigs: availableKeys,
                                modifiers: promptModifiers,
                                currentTree: getFullTreeContext(currentFolders),
                                customInstructions,
                                systemPrompt: combinedSystemPrompt,
                                maxRetries,
                                processingMode,
                                tagCount,
                                tagLanguage,
                                userHistory: latestUserHistoryRef.current
                            },
                            onProgress: (p) => {
                                setProgress({ current: p.processed, total: p.total });
                            },
                            onLog: (msg) => setLogs(prev => [...prev, msg])
                        });

                        setSessionTokenUsage(prev => ({
                            promptTokens: prev.promptTokens + tagResult.usage.promptTokens,
                            completionTokens: prev.completionTokens + tagResult.usage.completionTokens,
                            totalTokens: prev.totalTokens + tagResult.usage.totalTokens
                        }));

                        const tagsByUrl = new Map<string, string[]>();
                        tagResult.data.forEach(item => {
                            if (item && item.url && item.tags) {
                                tagsByUrl.set(item.url, item.tags);
                            }
                        });

                        const taggedNeeding = bookmarksNeedingTagging.map(bm => ({
                            ...bm,
                            tags: tagsByUrl.get(bm.url) || bm.tags || []
                        }));

                        allTaggedBookmarks = [...bookmarksWithExistingTags, ...taggedNeeding];
                    }

                    // Phase 2: Map tags to tree
                    const tagSet = new Set<string>();
                    allTaggedBookmarks.forEach(bm => {
                        bm.tags?.forEach(t => {
                            if (t && t.trim()) tagSet.add(t.trim());
                        });
                    });
                    const uniqueTags = Array.from(tagSet).slice(0, 600);
                    setLogs(prev => [...prev, `[Phase 2] Mapping ${uniqueTags.length} unique tags into folder taxonomy...`]);

                    const schemaResult = await orchestrator.execute<TagFolderSchema>({
                        type: 'map_folders',
                        bookmarks: [],
                        options: {
                            batchSize: 1,
                            profile: activeProfile,
                            apiConfigs: availableKeys,
                            modifiers: promptModifiers,
                            currentTree: getFullTreeContext(currentFolders),
                            customInstructions,
                            systemPrompt: combinedSystemPrompt,
                            uniqueTags,
                            maxRetries,
                            processingMode: 'sequential',
                            tagLanguage,
                            userHistory: latestUserHistoryRef.current
                        },
                        onProgress: (p) => {
                            setProgress({ current: p.processed, total: p.total });
                        },
                        onLog: (msg) => setLogs(prev => [...prev, msg])
                    });

                    setSessionTokenUsage(prev => ({
                        promptTokens: prev.promptTokens + schemaResult.usage.promptTokens,
                        completionTokens: prev.completionTokens + schemaResult.usage.completionTokens,
                        totalTokens: prev.totalTokens + schemaResult.usage.totalTokens
                    }));

                    const distributed = distributeBookmarksByTagSchema(allTaggedBookmarks, schemaResult.data);
                    const results: CategorizedBookmark[] = distributed.map(bm => ({
                        ...bm,
                        path: bm.path || [],
                        tags: bm.tags || [],
                        confidence: (bm as CategorizedBookmark).confidence ?? 85
                    }));

                    setProcessedBookmarksWithRef(prev => [...prev, ...results]);
                    updateFolderTree(results, autoCleanupEmptyFolders, true);
                    setIsProcessing(false);
                    addDetailedLog('success', 'Processing Complete', `Successfully categorized ${results.length} bookmarks via tag schema.`);
                    if (onProcessingComplete) onProcessingComplete(false);
                    return true;
                } else {
                    // Direct Categorization Mode
                    const result = await orchestrator.execute<CategorizedBookmark>({
                        type: 'categorize',
                        bookmarks: bookmarksToProcess,
                        options: {
                            batchSize,
                            profile: activeProfile,
                            apiConfigs: availableKeys,
                            modifiers: promptModifiers,
                            currentTree: getFullTreeContext(currentFolders),
                            customInstructions,
                            systemPrompt: combinedSystemPrompt,
                            maxRetries,
                            processingMode,
                            tagCount,
                            tagLanguage,
                            userHistory: latestUserHistoryRef.current
                        },
                        onProgress: (p) => {
                            setProgress({ current: p.processed, total: p.total });
                        },
                        onLog: (msg) => setLogs(prev => [...prev, msg])
                    });

                    const results = result.data;
                    setProcessedBookmarksWithRef(prev => [...prev, ...results]);
                    updateFolderTree(results, autoCleanupEmptyFolders, true);
                    
                    setSessionTokenUsage(prev => ({
                        promptTokens: prev.promptTokens + result.usage.promptTokens,
                        completionTokens: prev.completionTokens + result.usage.completionTokens,
                        totalTokens: prev.totalTokens + result.usage.totalTokens
                    }));

                    setIsProcessing(false);
                    addDetailedLog('success', 'Processing Complete', `Successfully categorized ${results.length} bookmarks.`);
                    if (onProcessingComplete) onProcessingComplete(false);
                    return true;
                }

            } catch (error: any) {
                if (error.partialResults && error.partialResults.length > 0) {
                    const partials = error.partialResults as CategorizedBookmark[];
                    setProcessedBookmarksWithRef(prev => [...prev, ...partials]);
                    updateFolderTree(partials, autoCleanupEmptyFolders, true);
                }
                if (error.usage) {
                    setSessionTokenUsage(prev => ({
                        promptTokens: prev.promptTokens + error.usage.promptTokens,
                        completionTokens: prev.completionTokens + error.usage.completionTokens,
                        totalTokens: prev.totalTokens + error.usage.totalTokens
                    }));
                }
                setErrorDetails(error.message);
                addDetailedLog('error', 'Processing Error', error.message);
                setIsProcessing(false);
                if (onProcessingComplete) onProcessingComplete(true);
                return false;
            }
        });
    }, [
        batchSize,
        maxRetries,
        processingMode,
        tagDrivenMode,
        tagCount,
        tagLanguage,
        promptModifiers,
        systemPrompt,
        customInstructions,
        addDetailedLog,
        onNotificationsAdd,
        onProcessingComplete,
        autoCleanupEmptyFolders,
        activeProfile,
        orchestrator,
        setProcessedBookmarksWithRef,
        updateFolderTree
    ]);

    const stopProcessing = useCallback(() => {
        stopProcessingRef.current = true;
        orchestrator.cancel();
        setLogs(prev => [...prev, 'Stopping processing gracefully...']);
    }, [orchestrator]);

    const forceStop = useCallback(() => {
        orchestrator.terminate();
        stopProcessingRef.current = true;
        addDetailedLog('info', 'Force stop initiated', 'All workers terminated immediately');
        setLogs(prev => [...prev, 'Processing forcefully stopped']);
        setErrorDetails('Processing was forcefully stopped.');
        setIsProcessing(false);
        if (onProcessingComplete) onProcessingComplete(true);
    }, [orchestrator, addDetailedLog, onProcessingComplete]);

    const resetProcessingState = useCallback(() => {
        setProcessedBookmarksWithRef([]);
        setProgress({ current: 0, total: 0 });
        setLogs([]);
        setErrorDetails(null);
        setSessionTokenUsage({ promptTokens: 0, completionTokens: 0, totalTokens: 0 });
    }, [setProcessedBookmarksWithRef]);

    return {
        isProcessing,
        progress,
        logs,
        detailedLogs,
        errorDetails,
        processedBookmarks,
        sessionTokenUsage,
        startProcessing,
        stopProcessing,
        forceStop,
        resetProcessingState,
        setProcessedBookmarks: setProcessedBookmarksWithRef,
        setLogs,
        setErrorDetails,
        setDetailedLogs,
        updateFolderTree
    };
};
