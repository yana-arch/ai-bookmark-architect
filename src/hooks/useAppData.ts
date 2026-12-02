import { useState, useEffect, useCallback } from 'react';
import { 
    type Bookmark, 
    type Folder, 
    AppState, 
    type ApiConfig, 
    type InstructionPreset, 
    type FolderTemplate, 
    type UserCorrection, 
    type AIProfile, 
    type Notification 
} from '@/types';
import { 
    DEFAULT_TEMPLATES, 
    DEFAULT_PROFILES 
} from '@/src/constants/defaults';
import { libraryRepo } from '@/src/db/repositories/library';
import { settingsRepo } from '@/src/db/repositories/settings';
import { systemRepo } from '@/src/db/repositories/system';
import { arrayToTree } from '@/src/utils/treeUtils';

export const useAppData = () => {
    const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
    const [folders, setFolders] = useState<(Folder | Bookmark)[]>([]);
    const [appState, setAppState] = useState<AppState>(AppState.EMPTY);
    const [isLoading, setIsLoading] = useState(true);

    const [apiConfigs, setApiConfigs] = useState<ApiConfig[]>([]);
    const [instructionPresets, setInstructionPresets] = useState<InstructionPreset[]>([]);
    const [folderTemplates, setFolderTemplates] = useState<FolderTemplate[]>([]);
    const [userCorrections, setUserCorrections] = useState<UserCorrection[]>([]);
    const [aiProfiles, setAiProfiles] = useState<AIProfile[]>([]);
    const [notifications, setNotifications] = useState<Notification[]>([]);

    const initializeDefaults = useCallback(async () => {
        const [savedTemplates, savedProfiles] = await Promise.all([
            settingsRepo.getTemplates(),
            settingsRepo.getProfiles(),
        ]);

        if (savedTemplates.length === 0) {
            await Promise.all(DEFAULT_TEMPLATES.map(t => settingsRepo.saveTemplate(t)));
            setFolderTemplates(DEFAULT_TEMPLATES);
        } else {
            setFolderTemplates(savedTemplates);
        }

        if (savedProfiles.length === 0) {
            await Promise.all(DEFAULT_PROFILES.map(p => settingsRepo.saveProfile(p)));
            setAiProfiles(DEFAULT_PROFILES);
        } else {
            setAiProfiles(savedProfiles);
        }
    }, []);

    const loadData = useCallback(async () => {
        setIsLoading(true);
        try {
            await initializeDefaults();

            const [
                savedFolders, savedBookmarks, savedApiConfigs,
                savedPresets, savedCorrections
            ] = await Promise.all([
                libraryRepo.getTree(),
                libraryRepo.getBookmarks(),
                settingsRepo.getApiConfigs(),
                settingsRepo.getPresets(),
                libraryRepo.getCorrections()
            ]);

            setBookmarks(savedBookmarks);
            setFolders(savedFolders || []);
            setApiConfigs(savedApiConfigs);
            setInstructionPresets(savedPresets);
            setUserCorrections(savedCorrections);

            if (savedBookmarks.length > 0) {
                setAppState(savedFolders && savedFolders.length > 0 ? AppState.STRUCTURED : AppState.LOADED);
            } else {
                setAppState(AppState.EMPTY);
            }
        } catch (error) {
            console.error('Failed to load initial data from IndexedDB:', error);
            setAppState(AppState.EMPTY);
        } finally {
            setIsLoading(false);
        }
    }, [initializeDefaults]);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const handleClearData = useCallback(async () => {
        if (window.confirm('Are you sure you want to clear all bookmarks and folders? Your API keys and settings will be preserved.')) {
            await systemRepo.clearLibrary();
            setBookmarks([]);
            setFolders([]);
            setAppState(AppState.EMPTY);
        }
    }, []);

    const handleFactoryReset = useCallback(async () => {
        if (window.confirm('CRITICAL ACTION: This will permanently wipe ALL bookmarks, folders, API keys, AI profiles, and custom templates. Proceed?')) {
            await systemRepo.factoryReset();
            setBookmarks([]);
            setFolders([]);
            setAppState(AppState.EMPTY);
            await initializeDefaults();
        }
    }, [initializeDefaults]);

    // Bookmark CRUD: Add
    const handleAddBookmark = useCallback(async (data: { title: string; url: string; parentId?: string | null; tags?: string[] }) => {
        const newBookmark: Bookmark = {
            id: `bm-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
            title: data.title.trim() || data.url,
            url: data.url.trim(),
            parentId: data.parentId || null,
            tags: data.tags || []
        };
        const updated = [newBookmark, ...bookmarks];
        setBookmarks(updated);
        await libraryRepo.syncBookmarks(updated);

        if (folders.length > 0) {
            const updatedFolders = arrayToTree(updated, folders);
            setFolders(updatedFolders);
            await libraryRepo.saveTree(updatedFolders);
        } else {
            setAppState(AppState.LOADED);
        }

        setNotifications(prev => [...prev, {
            id: `add-${Date.now()}`,
            message: `Added bookmark: "${newBookmark.title}"`,
            type: 'success',
            duration: 3000
        }]);
        return newBookmark;
    }, [bookmarks, folders]);

    // Bookmark CRUD: Update inline
    const handleUpdateBookmark = useCallback(async (id: string, updates: { title?: string; url?: string; tags?: string[] }) => {
        const updatedBookmarks = bookmarks.map(bm => bm.id === id ? { ...bm, ...updates } : bm);
        setBookmarks(updatedBookmarks);
        await libraryRepo.syncBookmarks(updatedBookmarks);

        if (folders.length > 0) {
            const updateTreeNodes = (items: (Folder | Bookmark)[]): (Folder | Bookmark)[] => {
                return items.map(item => {
                    if ('url' in item) {
                        return (item as Bookmark).id === id ? { ...item, ...updates } : item;
                    }
                    const f = item as Folder;
                    return { ...f, children: updateTreeNodes(f.children || []) };
                });
            };
            const updatedFolders = updateTreeNodes(folders);
            setFolders(updatedFolders);
            await libraryRepo.saveTree(updatedFolders);
        }
    }, [bookmarks, folders]);

    // Bookmark CRUD: Delete
    const handleDeleteBookmarks = useCallback(async (ids: string[]) => {
        const idSet = new Set(ids);
        const updatedBookmarks = bookmarks.filter(bm => !idSet.has(bm.id));
        setBookmarks(updatedBookmarks);
        await libraryRepo.syncBookmarks(updatedBookmarks);

        if (folders.length > 0) {
            const filterTree = (items: (Folder | Bookmark)[]): (Folder | Bookmark)[] => {
                return items.reduce<(Folder | Bookmark)[]>((acc, item) => {
                    if ('url' in item) {
                        if (!idSet.has((item as Bookmark).id)) acc.push(item);
                    } else {
                        const f = item as Folder;
                        acc.push({ ...f, children: filterTree(f.children || []) });
                    }
                    return acc;
                }, []);
            };
            const updatedFolders = filterTree(folders);
            setFolders(updatedFolders);
            await libraryRepo.saveTree(updatedFolders);
        }

        if (updatedBookmarks.length === 0) {
            setAppState(AppState.EMPTY);
        }

        setNotifications(prev => [...prev, {
            id: `del-${Date.now()}`,
            message: `Deleted ${ids.length} bookmark${ids.length > 1 ? 's' : ''}.`,
            type: 'info',
            duration: 3000
        }]);
    }, [bookmarks, folders]);

    // Bookmark CRUD: Bulk Move
    const handleBulkMoveBookmarks = useCallback(async (ids: string[], targetFolderId: string | 'root') => {
        const idSet = new Set(ids);
        let targetPath: string[] = [];
        if (targetFolderId !== 'root') {
            const findPath = (items: (Folder | Bookmark)[], id: string, currentPath: string[] = []): string[] | null => {
                for (const item of items) {
                    if ('url' in item) continue;
                    const folder = item as Folder;
                    const newPath = [...currentPath, folder.name];
                    if (folder.id === id) return newPath;
                    const subPath = findPath(folder.children || [], id, newPath);
                    if (subPath) return subPath;
                }
                return null;
            };
            targetPath = findPath(folders, targetFolderId) || [];
        }

        const updatedBookmarks = bookmarks.map(b =>
            idSet.has(b.id) ? { ...b, parentId: targetFolderId === 'root' ? null : targetFolderId, path: targetPath } : b
        );
        setBookmarks(updatedBookmarks);
        await libraryRepo.syncBookmarks(updatedBookmarks);

        if (folders.length > 0) {
            const updatedFolders = arrayToTree(updatedBookmarks, folders);
            setFolders(updatedFolders);
            await libraryRepo.saveTree(updatedFolders);
        }

        setNotifications(prev => [...prev, {
            id: `bulk-move-${Date.now()}`,
            message: `Moved ${ids.length} bookmark${ids.length > 1 ? 's' : ''} to [${targetPath.join(' > ') || 'Root'}].`,
            type: 'success',
            duration: 3000
        }]);
    }, [bookmarks, folders]);

    // Single Move with immutable tree update & learning
    const handleMoveBookmark = useCallback(async (bookmarkId: string, targetFolderId: string | 'root') => {
        const bookmark = bookmarks.find(b => b.id === bookmarkId);
        if (!bookmark) return;

        const originalPath = bookmark.path || [];

        let targetPath: string[] = [];
        if (targetFolderId !== 'root') {
            const findPath = (items: (Folder | Bookmark)[], id: string, currentPath: string[] = []): string[] | null => {
                for (const item of items) {
                    if ('url' in item) continue;
                    const folder = item as Folder;
                    const newPath = [...currentPath, folder.name];
                    if (folder.id === id) return newPath;
                    const subPath = findPath(folder.children || [], id, newPath);
                    if (subPath) return subPath;
                }
                return null;
            };
            targetPath = findPath(folders, targetFolderId) || [];
        }

        const updatedBookmarks = bookmarks.map(b =>
            b.id === bookmarkId ? { ...b, parentId: targetFolderId === 'root' ? null : targetFolderId, path: targetPath } : b
        );
        setBookmarks(updatedBookmarks);
        await libraryRepo.syncBookmarks(updatedBookmarks);

        // Immutable tree update
        const removeBookmarkFromTree = (items: (Folder | Bookmark)[]): (Folder | Bookmark)[] => {
            return items.reduce<(Folder | Bookmark)[]>((acc, item) => {
                if ('url' in item) {
                    if ((item as Bookmark).id !== bookmarkId) acc.push(item);
                } else {
                    const f = item as Folder;
                    acc.push({ ...f, children: removeBookmarkFromTree(f.children || []) });
                }
                return acc;
            }, []);
        };

        const addBookmarkToTree = (items: (Folder | Bookmark)[], targetId: string | 'root', bookmarkToAdd: Bookmark): (Folder | Bookmark)[] => {
            if (targetId === 'root') {
                return [...items, bookmarkToAdd];
            }
            return items.map(item => {
                if ('url' in item) return item;
                const folder = item as Folder;
                if (folder.id === targetId) {
                    return { ...folder, children: [...(folder.children || []), bookmarkToAdd] };
                }
                return { ...folder, children: addBookmarkToTree(folder.children || [], targetId, bookmarkToAdd) };
            });
        };

        const treeWithoutBookmark = removeBookmarkFromTree(folders);
        const updatedBookmark = updatedBookmarks.find(b => b.id === bookmarkId)!;
        const finalTree = addBookmarkToTree(treeWithoutBookmark, targetFolderId, updatedBookmark);

        setFolders(finalTree);
        await libraryRepo.saveTree(finalTree);

        // Record User Correction for AI Learning
        const correction: UserCorrection = {
            id: `corr-${Date.now()}`,
            originalBookmarkUrl: bookmark.url,
            originalPath,
            correctedPath: targetPath,
            timestamp: Date.now()
        };

        const updatedCorrections = [correction, ...userCorrections];
        setUserCorrections(updatedCorrections);
        await libraryRepo.addCorrection(correction);

        setNotifications(prev => [...prev, {
            id: `move-${Date.now()}`,
            message: `Moved to [${targetPath.join(' > ') || 'Root'}].`,
            type: 'success',
            duration: 3000
        }]);
    }, [bookmarks, folders, userCorrections]);

    // Folder CRUD: Create Folder
    const handleCreateFolder = useCallback(async (name: string, parentId: string | null = null) => {
        const folderName = name.trim();
        if (!folderName) return;

        const newFolder: Folder = {
            id: `folder-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: folderName,
            children: [],
            parentId
        };

        const addFolderToTree = (items: (Folder | Bookmark)[]): (Folder | Bookmark)[] => {
            if (!parentId || parentId === 'root') {
                return [...items, newFolder];
            }
            return items.map(item => {
                if ('url' in item) return item;
                const f = item as Folder;
                if (f.id === parentId) {
                    return { ...f, children: [...(f.children || []), newFolder] };
                }
                return { ...f, children: addFolderToTree(f.children || []) };
            });
        };

        const updatedFolders = addFolderToTree(folders);
        setFolders(updatedFolders);
        await libraryRepo.saveTree(updatedFolders);
        if (appState === AppState.LOADED || appState === AppState.EMPTY) {
            setAppState(AppState.STRUCTURED);
        }

        setNotifications(prev => [...prev, {
            id: `folder-add-${Date.now()}`,
            message: `Created folder "${folderName}".`,
            type: 'success',
            duration: 3000
        }]);
    }, [folders, appState]);

    // Folder CRUD: Rename Folder
    const handleRenameFolder = useCallback(async (folderId: string, newName: string) => {
        const trimmed = newName.trim();
        if (!trimmed) return;

        const renameInTree = (items: (Folder | Bookmark)[]): (Folder | Bookmark)[] => {
            return items.map(item => {
                if ('url' in item) return item;
                const f = item as Folder;
                if (f.id === folderId) {
                    return { ...f, name: trimmed };
                }
                return { ...f, children: renameInTree(f.children || []) };
            });
        };

        const updatedFolders = renameInTree(folders);
        setFolders(updatedFolders);
        await libraryRepo.saveTree(updatedFolders);

        setNotifications(prev => [...prev, {
            id: `folder-rename-${Date.now()}`,
            message: `Renamed folder to "${trimmed}".`,
            type: 'info',
            duration: 3000
        }]);
    }, [folders]);

    // Folder CRUD: Delete Folder
    const handleDeleteFolder = useCallback(async (folderId: string) => {
        if (!window.confirm('Delete this folder? Bookmarks inside will be moved to Root.')) return;

        const collectBookmarkIds = (items: (Folder | Bookmark)[]): string[] => {
            const ids: string[] = [];
            for (const item of items) {
                if ('url' in item) ids.push((item as Bookmark).id);
                else ids.push(...collectBookmarkIds((item as Folder).children || []));
            }
            return ids;
        };

        let targetFolder: Folder | null = null;
        const findAndRemove = (items: (Folder | Bookmark)[]): (Folder | Bookmark)[] => {
            return items.reduce<(Folder | Bookmark)[]>((acc, item) => {
                if ('url' in item) {
                    acc.push(item);
                } else {
                    const f = item as Folder;
                    if (f.id === folderId) {
                        targetFolder = f;
                    } else {
                        acc.push({ ...f, children: findAndRemove(f.children || []) });
                    }
                }
                return acc;
            }, []);
        };

        const updatedFolders = findAndRemove(folders);
        setFolders(updatedFolders);
        await libraryRepo.saveTree(updatedFolders);

        if (targetFolder) {
            const displacedIds = new Set(collectBookmarkIds((targetFolder as Folder).children || []));
            if (displacedIds.size > 0) {
                const updatedBookmarks = bookmarks.map(b => 
                    displacedIds.has(b.id) ? { ...b, parentId: null, path: [] } : b
                );
                setBookmarks(updatedBookmarks);
                await libraryRepo.syncBookmarks(updatedBookmarks);
            }
        }

        setNotifications(prev => [...prev, {
            id: `folder-del-${Date.now()}`,
            message: 'Folder deleted. Contained bookmarks moved to Root.',
            type: 'info',
            duration: 3000
        }]);
    }, [folders, bookmarks]);

    const refreshData = loadData;

    return {
        bookmarks,
        setBookmarks,
        folders,
        setFolders,
        appState,
        setAppState,
        isLoading,
        apiConfigs,
        setApiConfigs,
        instructionPresets,
        setInstructionPresets,
        folderTemplates,
        setFolderTemplates,
        userCorrections,
        setUserCorrections,
        aiProfiles,
        setAiProfiles,
        notifications,
        setNotifications,
        handleClearData,
        handleFactoryReset,
        handleAddBookmark,
        handleUpdateBookmark,
        handleDeleteBookmarks,
        handleBulkMoveBookmarks,
        handleMoveBookmark,
        handleCreateFolder,
        handleRenameFolder,
        handleDeleteFolder,
        refreshData
    };
};
