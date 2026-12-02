import { useState, useCallback, useRef } from 'react';
import { Bookmark, BrokenLinkCheckState, AppState, Folder } from '@/types';
import { perfMonitor } from '@/src/performance';
import { arrayToTree } from '@/src/utils/treeUtils';
import { libraryRepo } from '@/src/db/repositories/library';

export const useBrokenLinks = (
    bookmarks: Bookmark[],
    setBookmarks: (bookmarks: Bookmark[]) => void,
    appState: AppState,
    setFolders: (folders: (Folder | Bookmark)[]) => void,
    setAppState: (state: AppState) => void
) => {
    const [brokenLinks, setBrokenLinks] = useState<Bookmark[]>([]);
    const [brokenLinkCheckState, setBrokenLinkCheckState] = useState<BrokenLinkCheckState>(BrokenLinkCheckState.IDLE);
    const [brokenLinkCheckProgress, setBrokenLinkCheckProgress] = useState({ current: 0, total: 0 });
    const [isBrokenLinkModalOpen, setIsBrokenLinkModalOpen] = useState(false);
    const abortControllerRef = useRef<AbortController | null>(null);

    const isLinkBroken = async (url: string, signal?: AbortSignal): Promise<boolean> => {
        try {
            const combinedSignal = signal 
                ? AbortSignal.any([signal, AbortSignal.timeout(5000)])
                : AbortSignal.timeout(5000);
            await fetch(url, { mode: 'no-cors', signal: combinedSignal });
            return false;
        } catch {
            return true;
        }
    };

    const handleStartBrokenLinkCheck = useCallback(async () => {
        if (brokenLinkCheckState === BrokenLinkCheckState.CHECKING) return;
        
        abortControllerRef.current = new AbortController();
        const signal = abortControllerRef.current.signal;

        await perfMonitor.timeAsyncFunction('check_broken_links', async () => {
            setBrokenLinkCheckState(BrokenLinkCheckState.CHECKING);
            setBrokenLinkCheckProgress({ current: 0, total: bookmarks.length });
            const foundBrokenLinks: Bookmark[] = [];
            const BATCH_SIZE = 10;
            const DELAY_MS = 150;

            for (let i = 0; i < bookmarks.length; i += BATCH_SIZE) {
                if (signal.aborted) break;
                const batch = bookmarks.slice(i, i + BATCH_SIZE);
                const promises = batch.map(bm => isLinkBroken(bm.url, signal).then(isBroken => ({ isBroken, bm })));

                const results = await Promise.all(promises);
                if (signal.aborted) break;

                results.forEach(result => {
                    if (result.isBroken) {
                        foundBrokenLinks.push(result.bm);
                    }
                });

                setBrokenLinkCheckProgress(prev => ({ ...prev, current: Math.min(i + batch.length, bookmarks.length) }));
                if (i + BATCH_SIZE < bookmarks.length && !signal.aborted) {
                    await new Promise(resolve => setTimeout(resolve, DELAY_MS));
                }
            }

            if (!signal.aborted) {
                setBrokenLinks(foundBrokenLinks);
                setBrokenLinkCheckState(BrokenLinkCheckState.IDLE);
                if (foundBrokenLinks.length > 0) {
                    setIsBrokenLinkModalOpen(true);
                }
            }
        });
    }, [brokenLinkCheckState, bookmarks]);

    const handleCancelBrokenLinkCheck = useCallback(() => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
            abortControllerRef.current = null;
        }
        setBrokenLinkCheckState(BrokenLinkCheckState.IDLE);
    }, []);

    const handleCleanBrokenLinks = useCallback(async () => {
        await perfMonitor.timeAsyncFunction('clean_broken_links', async () => {
            const brokenLinkIds = new Set(brokenLinks.map(bl => bl.id));
            const cleanedBookmarks = bookmarks.filter(bm => !brokenLinkIds.has(bm.id));

            await libraryRepo.syncBookmarks(cleanedBookmarks);
            setBookmarks(cleanedBookmarks);

            if (appState === AppState.STRUCTURED) {
                const updatedFolders = arrayToTree(cleanedBookmarks);
                await libraryRepo.saveTree(updatedFolders);
                setFolders(updatedFolders);
            } else if (appState === AppState.REVIEW || appState === AppState.ERROR) {
                await libraryRepo.saveTree([]);
                setFolders([]);
                setAppState(AppState.LOADED);
            }

            setIsBrokenLinkModalOpen(false);
            setBrokenLinks([]);
        });
    }, [brokenLinks, bookmarks, appState, setBookmarks, setFolders, setAppState]);

    return {
        brokenLinks,
        brokenLinkCheckState,
        brokenLinkCheckProgress,
        isBrokenLinkModalOpen,
        setIsBrokenLinkModalOpen,
        handleStartBrokenLinkCheck,
        handleCancelBrokenLinkCheck,
        handleCleanBrokenLinks
    };
};
