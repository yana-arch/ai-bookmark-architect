import { useState, useCallback } from 'react';
import { Bookmark, Folder, AppState, Notification, ExportOptions } from '@/types';
import { perfMonitor } from '@/src/performance';
import { normalizeURL } from '@/src/utils/urlUtils';
import { parseHTMLBookmarks, parseCSVBookmarks, exportBookmarksToCSV } from '@/src/services/bookmarkParser';
import { libraryRepo } from '@/src/db/repositories/library';
import { arrayToTree } from '@/src/utils/treeUtils';

export const useImportExport = (
    bookmarks: Bookmark[],
    folders: (Folder | Bookmark)[],
    setBookmarks: (bookmarks: Bookmark[]) => void,
    setFolders: (folders: (Folder | Bookmark)[]) => void,
    setAppState: (state: AppState) => void,
    setNotifications: (callback: (prev: Notification[]) => Notification[]) => void
) => {
    const [showImportModal, setShowImportModal] = useState(false);
    const [importFileName, setImportFileName] = useState<string>('');
    const [previewBookmarks, setPreviewBookmarks] = useState<Bookmark[]>([]);
    const [isExportModalOpen, setIsExportModalOpen] = useState(false);
    const [isKeyInputModalOpen, setIsKeyInputModalOpen] = useState(false);
    const [keyInputMode, setKeyInputMode] = useState<'upload' | 'import'>('upload');
    const [importFile, setImportFile] = useState<File | null>(null);

    const handleFileLoaded = useCallback(async (fileName: string, loadedBookmarks: Bookmark[]) => {
        setImportFileName(fileName);
        setPreviewBookmarks(loadedBookmarks);
        setShowImportModal(true);
    }, []);

    const handleFileSelect = useCallback((file: File | null) => {
        if (!file) {
            setImportFile(null);
            setImportFileName('');
            setPreviewBookmarks([]);
            return;
        }

        setImportFile(file);
        const reader = new FileReader();
        reader.onload = (event) => {
            const content = event.target?.result as string;
            if (content) {
                try {
                    let parsedBookmarks: Bookmark[] = [];
                    if (file.name.endsWith('.html')) {
                        parsedBookmarks = parseHTMLBookmarks(content);
                    } else if (file.name.endsWith('.csv')) {
                        parsedBookmarks = parseCSVBookmarks(content);
                    } else if (file.name.endsWith('.json')) {
                        const raw = JSON.parse(content);
                        const arr = Array.isArray(raw) ? raw : (raw.bookmarks || []);
                        if (!Array.isArray(arr)) {
                            throw new Error('JSON file must contain an array of bookmarks or have a "bookmarks" array.');
                        }
                        if (arr.some((item: any) => !item.title || !item.url)) {
                            throw new Error('Each bookmark must have "title" and "url" fields.');
                        }
                        parsedBookmarks = arr;
                    }
                    setImportFileName(file.name);
                    setPreviewBookmarks(parsedBookmarks);
                } catch (error: any) {
                    alert(`Lỗi khi đọc file: ${error.message}`);
                    setImportFile(null);
                }
            }
        };
        reader.readAsText(file);
    }, []);

    const handleImportClick = useCallback(() => {
        // Create a hidden file input to trigger file selection
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.html,.csv,.json';
        input.multiple = false;
        input.onchange = (e) => {
            const file = (e.target as HTMLInputElement).files?.[0];
            if (file) {
                handleFileSelect(file);
            }
        };
        input.click();
    }, [handleFileSelect]);

    const processImport = useCallback(async (mode: 'merge' | 'overwrite') => {
        if (previewBookmarks.length === 0) return;
        await perfMonitor.timeAsyncFunction('process_import', async () => {

            let combinedBookmarks: Bookmark[] = [];
            let newFolders: (Folder | Bookmark)[] = [];

            if (mode === 'merge') {
                const urlMap = new Map(bookmarks.map(bm => [normalizeURL(bm.url), bm]));

                // For merge, add new bookmarks and update existing ones if new ones have tags
                const newBookmarks = previewBookmarks.filter(bm => !urlMap.has(normalizeURL(bm.url)));
                const existingToUpdate = previewBookmarks.filter(bm => urlMap.has(normalizeURL(bm.url)));

                // Create a copy of existing bookmarks
                const updatedExisting = bookmarks.map(bm => {
                    const normalizedUrl = normalizeURL(bm.url);
                    const newInfo = existingToUpdate.find(ni => normalizeURL(ni.url) === normalizedUrl);
                    if (newInfo && newInfo.tags && newInfo.tags.length > 0) {
                        const mergedTags = Array.from(new Set([...(bm.tags || []), ...newInfo.tags]));
                        return { ...bm, tags: mergedTags };
                    }
                    return bm;
                });

                combinedBookmarks = [...updatedExisting, ...newBookmarks];

                if (folders.length > 0) {
                    newFolders = arrayToTree(newBookmarks, folders);
                    await libraryRepo.saveTree(newFolders);
                    setFolders(newFolders);
                    setAppState(AppState.STRUCTURED);
                } else {
                    setFolders([]);
                    setAppState(AppState.LOADED);
                }
            } else { // overwrite
                combinedBookmarks = previewBookmarks;
                await libraryRepo.saveTree([]);
                setFolders([]);
                setAppState(AppState.LOADED);
            }

            await libraryRepo.syncBookmarks(combinedBookmarks);
            setBookmarks(combinedBookmarks);
            setShowImportModal(false);
            setImportFileName('');
            setPreviewBookmarks([]);
        });
    }, [previewBookmarks, bookmarks, folders, setBookmarks, setFolders, setAppState]);

    const handleExportBookmarks = useCallback(async (options: ExportOptions) => {
        await perfMonitor.timeAsyncFunction('export_bookmarks', async () => {
            // Filter bookmarks based on options
            let filteredBookmarks = bookmarks;

            // Filter by folders
            if (options.selectedFolders && options.selectedFolders.length > 0) {
                // Create a function to recursively get all bookmark IDs in selected folders
                const getBookmarksInSelectedFolders = (folderItems: (Folder | Bookmark)[], selectedFolderIds: string[], collectedBookmarkIds: Set<string> = new Set()): Set<string> => {
                    folderItems.forEach(item => {
                        if ('children' in item) {
                            // Check if this folder or any of its path matches selected folders
                            const isSelected = selectedFolderIds.some(selectedId => {
                                // Check if the folder ID matches or if it's part of the path
                                return item.id === selectedId || selectedId.includes(item.id);
                            });

                            if (isSelected) {
                                // Add all bookmarks in this folder and subfolders
                                const collectBookmarks = (folder: Folder) => {
                                    folder.children.forEach(child => {
                                        if ('url' in child) {
                                            collectedBookmarkIds.add(child.id);
                                        } else {
                                            collectBookmarks(child as Folder);
                                        }
                                    });
                                };
                                collectBookmarks(item as Folder);
                            } else {
                                // Recursively check children
                                getBookmarksInSelectedFolders(item.children, selectedFolderIds, collectedBookmarkIds);
                            }
                        }
                    });
                    return collectedBookmarkIds;
                };

                const selectedBookmarkIds = getBookmarksInSelectedFolders(folders, options.selectedFolders);
                filteredBookmarks = filteredBookmarks.filter(bm => selectedBookmarkIds.has(bm.id));
            }

            // Filter by tags
            if (options.selectedTags && options.selectedTags.length > 0) {
                filteredBookmarks = filteredBookmarks.filter(bm =>
                    options.selectedTags.some((tag: string) => bm.tags?.includes(tag))
                );
            }

            // Build export content based on format
            let content: string;
            let mimeType: string;
            let fileName: string;

            const validUrls = new Set(filteredBookmarks.map(b => b.url));
            const filterTreeByBookmarks = (items: (Folder | Bookmark)[]): (Folder | Bookmark)[] => {
                return items.reduce<(Folder | Bookmark)[]>((acc, item) => {
                    if ('url' in item) {
                        if (validUrls.has((item as Bookmark).url)) {
                            acc.push(item);
                        }
                    } else {
                        const folder = item as Folder;
                        const children = filterTreeByBookmarks(folder.children || []);
                        if (children.length > 0) {
                            acc.push({ ...folder, children });
                        }
                    }
                    return acc;
                }, []);
            };

            const treeForExport = folders.length > 0 
                ? filterTreeByBookmarks(folders)
                : arrayToTree(filteredBookmarks);

            if (options.format === 'html') {
                const buildHtml = (items: (Folder | Bookmark)[], level: number): string => {
                    let html = '';
                    const indent = ' '.repeat(level * 4);

                    items.forEach(item => {
                        if ('url' in item) { // It's a bookmark
                            const tagsAttribute = item.tags && item.tags.length > 0 ? ` TAGS="${item.tags.join(',')}"` : '';
                            html += `${indent}<DT><A HREF="${item.url}"${tagsAttribute}>${item.title}</A>\n`;
                        } else { // It's a folder
                            html += `${indent}<DT><H3>${item.name}</H3>\n`;
                            if (item.children && item.children.length > 0) {
                                html += `${indent}<DL><p>\n`;
                                html += buildHtml(item.children, level + 1);
                                html += `${indent}</DL><p>\n`;
                            }
                        }
                    });
                    return html;
                };

                const bookmarksHtml = buildHtml(treeForExport, 1);
                content = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<!-- This is an automatically generated file.
     It will be read and overwritten.
     DO NOT EDIT! -->
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
${bookmarksHtml}</DL><p>`;
                mimeType = 'text/html';
                fileName = 'bookmarks_export.html';
            } else if (options.format === 'csv') {
                content = exportBookmarksToCSV(filteredBookmarks);
                mimeType = 'text/csv';
                fileName = 'bookmarks_export.csv';
            } else if (options.format === 'json') {
                content = JSON.stringify(filteredBookmarks, null, 2);
                mimeType = 'application/json';
                fileName = 'bookmarks_export.json';
            } else if (options.format === 'md') {
                const buildMarkdown = (items: (Folder | Bookmark)[], level: number): string => {
                    let md = '';
                    items.forEach(item => {
                        if ('url' in item) { // It's a bookmark
                            md += `${'  '.repeat(level)}- [${item.title}](${item.url})`;
                            if (item.tags && item.tags.length > 0) {
                                md += ` (Tags: ${item.tags.join(', ')})`;
                            }
                            md += '\n';
                        } else { // It's a folder
                            md += `${'#'.repeat(level + 1)} ${item.name}\n\n`;
                            if (item.children && item.children.length > 0) {
                                md += buildMarkdown(item.children, level + 1);
                            }
                        }
                    });
                    return md;
                };

                content = buildMarkdown(treeForExport, 0);
                mimeType = 'text/markdown';
                fileName = 'bookmarks_export.md';
            } else {
                throw new Error(`Unsupported export format: ${options.format}`);
            }

            const blob = new Blob([content], { type: mimeType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        });
    }, [folders, bookmarks]);

    const handleUploadData = useCallback(async (key: string) => {
        await perfMonitor.timeAsyncFunction('upload_data', async () => {
            try {
                // Dynamic import to split code
                const { supabaseKeyBackupService } = await import('../services/supabaseBackupService');
                const metadata = {
                    name: `Backup ${new Date().toLocaleString('vi-VN')}`,
                    description: `Manual backup with ${bookmarks.length} bookmarks`,
                    bookmarkCount: bookmarks.length,
                    folderCount: folders.length,
                    type: 'manual' as const,
                    size: 0, // Will be calculated by service
                    timestamp: Date.now(),
                    status: 'completed' as const,
                };

                await supabaseKeyBackupService.uploadBackup(key, { bookmarks, folders: folders as Folder[] }, metadata);

                setNotifications(prev => [...prev, {
                    id: `upload-success-${Date.now()}`,
                    message: 'Cloud backup uploaded successfully.',
                    type: 'success'
                }]);
            } catch (error: any) {
                setNotifications(prev => [...prev, {
                    id: `upload-error-${Date.now()}`,
                    message: `Upload thất bại: ${error.message}`,
                    type: 'error'
                }]);
                throw error;
            }
        });
    }, [bookmarks, folders, setNotifications]);

    const handleImportData = useCallback(async (key: string) => {
        await perfMonitor.timeAsyncFunction('import_data', async () => {
            try {
                const { supabaseKeyBackupService } = await import('../services/supabaseBackupService');
                const result = await supabaseKeyBackupService.downloadBackup(key);

                // Save imported data
                await libraryRepo.syncBookmarks(result.data.bookmarks);
                await libraryRepo.saveTree(result.data.folders);

                // Update state
                setBookmarks(result.data.bookmarks);
                setFolders(result.data.folders);
                setAppState(AppState.STRUCTURED);

                setNotifications(prev => [...prev, {
                    id: `import-success-${Date.now()}`,
                    message: `Import successful! Loaded ${result.data.bookmarks.length} bookmarks.`,
                    type: 'success'
                }]);
            } catch (error: any) {
                setNotifications(prev => [...prev, {
                    id: `import-error-${Date.now()}`,
                    message: `Import failed: ${error.message}`,
                    type: 'error'
                }]);
                throw error;
            }
        });
    }, [setBookmarks, setFolders, setAppState, setNotifications]);

    const handleDeleteBackup = useCallback(async (id: string) => {
        await perfMonitor.timeAsyncFunction('delete_backup', async () => {
            try {
                const { supabaseKeyBackupService } = await import('../services/supabaseBackupService');
                await supabaseKeyBackupService.deleteBackup(id);
                setNotifications(prev => [...prev, {
                    id: `delete-success-${Date.now()}`,
                    message: 'Backup deleted successfully.',
                    type: 'success'
                }]);
            } catch (error: any) {
                setNotifications(prev => [...prev, {
                    id: `delete-error-${Date.now()}`,
                    message: `Delete failed: ${error.message}`,
                    type: 'error'
                }]);
                throw error;
            }
        });
    }, [setNotifications]);

    return {
        showImportModal,
        setShowImportModal,
        importFileName,
        setImportFileName,
        previewBookmarks,
        setPreviewBookmarks,
        isExportModalOpen,
        setIsExportModalOpen,
        isKeyInputModalOpen,
        setIsKeyInputModalOpen,
        keyInputMode,
        setKeyInputMode,
        handleImportClick,
        processImport,
        handleExportBookmarks,
        handleUploadData,
        handleImportData,
        handleDeleteBackup,
        handleFileLoaded,
        importFile,
        handleFileSelect
    };
};
