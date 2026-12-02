import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import type { Bookmark, CategorizedBookmark, Folder } from '@/types';
import { AppState } from '@/types';
import {
    OpenBookIcon, MoveIcon, PencilIcon, TrashIcon,
    PlusIcon, XIcon, ClipboardIcon
} from '@/src/components/ui/Icons';
import { useApp } from '@/src/context/AppContext';
import MoveBookmarkModal from '@/src/components/modals/MoveBookmarkModal';

interface BookmarkListProps {
    bookmarks: Bookmark[];
    folderName: string;
    noBookmarksMessage?: string;
    processedBookmarks?: CategorizedBookmark[];
    onUpdateProposedBookmark?: (url: string, newPath: string[]) => void;
    onRevertProposedBookmark?: (url: string) => void;
}

type SortOption = 'default' | 'title-asc' | 'title-desc' | 'domain' | 'confidence' | 'tags';
type ConfidenceFilter = 'all' | 'high' | 'medium' | 'low';

const BookmarkItem: React.FC<{
    bookmark: Bookmark;
    isSelected: boolean;
    onToggleSelect: (id: string) => void;
    onMoveClick: (bookmark: Bookmark) => void;
    onDeleteClick: (id: string) => void;
    onUpdateBookmark: (id: string, updates: { title?: string; url?: string; tags?: string[] }) => Promise<void>;
    appState: AppState;
    proposedBookmark?: CategorizedBookmark;
    onRevertProposed?: (url: string) => void;
    onDragStart: (e: React.DragEvent, id: string) => void;
}> = React.memo(({
    bookmark, isSelected, onToggleSelect, onMoveClick, onDeleteClick,
    onUpdateBookmark, appState, proposedBookmark, onRevertProposed, onDragStart
}) => {
    const [isEditing, setIsEditing] = useState(false);
    const [editTitle, setEditTitle] = useState(bookmark.title);
    const [editUrl, setEditUrl] = useState(bookmark.url);
    const [editTags, setEditTags] = useState((bookmark.tags || []).join(', '));
    const [isCopied, setIsCopied] = useState(false);

    const getSafeFaviconUrl = (url: string) => {
        try {
            if (!url || url === 'about:blank' || !url.startsWith('http')) return null;
            const domain = new URL(url).hostname;
            return `https://www.google.com/s2/favicons?sz=32&domain_url=${domain}`;
        } catch {
            return null;
        }
    };

    const [imgSrc, setImgSrc] = useState<string | null>(getSafeFaviconUrl(bookmark.url));
    const [hasError, setHasError] = useState(false);
    const FALLBACK_IMAGE = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

    // Confidence
    const categorized = (proposedBookmark || bookmark) as CategorizedBookmark;
    const confidence = categorized.confidence;

    const getConfidenceColor = (score: number) => {
        if (score >= 90) return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
        if (score >= 70) return 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30';
        return 'text-red-400 bg-red-500/10 border-red-500/30';
    };

    const handleCopyUrl = async (e: React.MouseEvent) => {
        e.stopPropagation();
        try {
            await navigator.clipboard.writeText(bookmark.url);
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
        } catch (err) {
            console.error('Failed to copy URL', err);
        }
    };

    const handleSaveEdit = async () => {
        if (!editTitle.trim() || !editUrl.trim()) return;
        const parsedTags = editTags
            .split(',')
            .map(t => t.trim())
            .filter(Boolean);
        await onUpdateBookmark(bookmark.id, {
            title: editTitle.trim(),
            url: editUrl.trim(),
            tags: parsedTags
        });
        setIsEditing(false);
    };

    const oldPathStr = (bookmark.path || []).join(' > ') || 'Root';
    const proposedPathStr = (proposedBookmark?.path || []).join(' > ') || 'Root';
    const isPathChanged = appState === AppState.REVIEW && proposedBookmark && oldPathStr !== proposedPathStr;

    if (isEditing) {
        return (
            <div className="p-3 bg-gray-900/90 rounded-xl border border-emerald-500/50 space-y-2">
                <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase w-12">Title:</span>
                    <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                </div>
                <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase w-12">URL:</span>
                    <input
                        type="text"
                        value={editUrl}
                        onChange={(e) => setEditUrl(e.target.value)}
                        className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500 font-mono"
                    />
                </div>
                <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-bold text-gray-400 uppercase w-12">Tags:</span>
                    <input
                        type="text"
                        placeholder="tag1, tag2, tag3"
                        value={editTags}
                        onChange={(e) => setEditTags(e.target.value)}
                        className="flex-1 bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500"
                    />
                </div>
                <div className="flex justify-end space-x-2 pt-1">
                    <button
                        onClick={() => setIsEditing(false)}
                        className="px-2.5 py-1 text-xs text-gray-400 hover:text-white rounded hover:bg-gray-800"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSaveEdit}
                        className="px-3 py-1 text-xs bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded"
                    >
                        Save
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div
            draggable
            onDragStart={(e) => onDragStart(e, bookmark.id)}
            className={`p-3 rounded-xl transition-all duration-150 group border ${
                isSelected
                    ? 'bg-emerald-500/10 border-emerald-500/40 shadow-sm'
                    : 'hover:bg-gray-700/40 border-transparent hover:border-white/5'
            }`}
        >
            <div className="flex items-center">
                {/* Multi-select Checkbox */}
                <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(bookmark.id)}
                    className="w-4 h-4 mr-3 rounded border-gray-600 bg-gray-800 text-emerald-500 focus:ring-0 focus:ring-offset-0 cursor-pointer flex-shrink-0"
                />

                {/* Favicon */}
                {!hasError && imgSrc ? (
                    <img
                        src={imgSrc}
                        alt=""
                        className="w-4 h-4 mr-3 flex-shrink-0 rounded shadow"
                        loading="lazy"
                        onError={() => {
                            setHasError(true);
                            setImgSrc(FALLBACK_IMAGE);
                        }}
                    />
                ) : (
                    <div className="w-4 h-4 mr-3 flex-shrink-0 flex items-center justify-center bg-gray-700/50 rounded text-gray-400">
                        <svg className="w-2.5 h-2.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    </div>
                )}

                {/* Content */}
                <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                        <p className="text-xs font-semibold text-gray-100 truncate group-hover:text-white transition-colors">
                            {bookmark.title}
                        </p>
                        {typeof confidence !== 'undefined' && (
                            <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-tight flex-shrink-0 ${getConfidenceColor(confidence)}`}>
                                {confidence}% Match
                            </span>
                        )}
                    </div>
                    <p className="text-[11px] text-gray-500 truncate font-mono mt-0.5">{bookmark.url}</p>

                    {/* Review Diff Badge */}
                    {appState === AppState.REVIEW && proposedBookmark && (
                        <div className="mt-1.5 flex items-center flex-wrap gap-1.5 text-[10px]">
                            <span className="font-medium text-gray-400">Path:</span>
                            <span className="px-1.5 py-0.5 bg-gray-800 text-gray-400 rounded font-mono truncate max-w-[140px]">
                                {oldPathStr}
                            </span>
                            <span className="text-emerald-400 font-bold">→</span>
                            <span className={`px-1.5 py-0.5 rounded font-mono font-semibold truncate max-w-[180px] ${
                                isPathChanged
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                    : 'bg-gray-800 text-gray-300'
                            }`}>
                                {proposedPathStr}
                            </span>
                            {isPathChanged && onRevertProposed && (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onRevertProposed(bookmark.url);
                                    }}
                                    className="ml-1 text-[9px] text-gray-400 hover:text-yellow-400 underline"
                                    title="Revert to original path"
                                >
                                    Revert
                                </button>
                            )}
                        </div>
                    )}
                </div>

                {/* Item Actions */}
                <div className="flex items-center space-x-1 ml-3 opacity-80 group-hover:opacity-100 transition-opacity">
                    <button
                        onClick={handleCopyUrl}
                        className="p-1 text-gray-400 hover:text-white rounded hover:bg-white/5 transition-colors"
                        title={isCopied ? 'Copied!' : 'Copy URL'}
                    >
                        {isCopied ? (
                            <span className="text-[10px] text-emerald-400 font-bold px-1">✓</span>
                        ) : (
                            <ClipboardIcon className="w-3.5 h-3.5" />
                        )}
                    </button>
                    <button
                        onClick={() => {
                            setEditTitle(bookmark.title);
                            setEditUrl(bookmark.url);
                            setEditTags((bookmark.tags || []).join(', '));
                            setIsEditing(true);
                        }}
                        className="p-1 text-gray-400 hover:text-sky-400 rounded hover:bg-white/5 transition-colors"
                        title="Edit Bookmark"
                    >
                        <PencilIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                        onClick={() => onMoveClick(bookmark)}
                        className="p-1 text-gray-400 hover:text-yellow-400 rounded hover:bg-white/5 transition-colors"
                        title="Move to Folder"
                    >
                        <MoveIcon className="w-3.5 h-3.5" />
                    </button>
                    <button
                        onClick={() => onDeleteClick(bookmark.id)}
                        className="p-1 text-gray-400 hover:text-red-400 rounded hover:bg-white/5 transition-colors"
                        title="Delete Bookmark"
                    >
                        <TrashIcon className="w-3.5 h-3.5" />
                    </button>
                    <a
                        href={bookmark.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-semibold text-gray-300 hover:text-white px-2.5 py-1 rounded-md bg-white/5 hover:bg-emerald-600 transition-colors ml-1 border border-white/5"
                    >
                        Open
                    </a>
                </div>
            </div>

            {/* Tags */}
            {bookmark.tags && bookmark.tags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5 pl-7">
                    {bookmark.tags.slice(0, 5).map((tag, idx) => (
                        <span
                            key={idx}
                            className="px-2 py-0.5 text-[9px] font-semibold bg-gray-800/80 text-gray-400 rounded border border-white/5 uppercase tracking-wider"
                        >
                            {tag}
                        </span>
                    ))}
                    {bookmark.tags.length > 5 && (
                        <span className="px-1.5 py-0.5 text-[9px] text-gray-500 font-mono">
                            +{bookmark.tags.length - 5}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
});

// Virtual scrolling component with dynamic resize observer
const VirtualizedBookmarkList: React.FC<{
    bookmarks: Bookmark[];
    itemHeight: number;
    containerHeight: number;
    selectedIds: Set<string>;
    onToggleSelect: (id: string) => void;
    onMoveClick: (bookmark: Bookmark) => void;
    onDeleteClick: (id: string) => void;
    onUpdateBookmark: (id: string, updates: { title?: string; url?: string; tags?: string[] }) => Promise<void>;
    appState: AppState;
    processedMap?: Map<string, CategorizedBookmark>;
    onRevertProposed?: (url: string) => void;
    onDragStart: (e: React.DragEvent, id: string) => void;
}> = ({
    bookmarks, itemHeight, containerHeight, selectedIds, onToggleSelect,
    onMoveClick, onDeleteClick, onUpdateBookmark, appState, processedMap,
    onRevertProposed, onDragStart
}) => {
    const [scrollTop, setScrollTop] = useState(0);

    const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
        setScrollTop(e.currentTarget.scrollTop);
    }, []);

    const visibleRange = useMemo(() => {
        const start = Math.floor(scrollTop / itemHeight);
        const end = Math.min(
            start + Math.ceil(containerHeight / itemHeight) + 3,
            bookmarks.length
        );
        return { start: Math.max(0, start - 1), end };
    }, [scrollTop, itemHeight, containerHeight, bookmarks.length]);

    const visibleBookmarks = useMemo(() => {
        return bookmarks.slice(visibleRange.start, visibleRange.end);
    }, [bookmarks, visibleRange]);

    const totalHeight = bookmarks.length * itemHeight;
    const offsetY = visibleRange.start * itemHeight;

    return (
        <div
            className="flex-1 overflow-y-auto custom-scrollbar"
            style={{ height: containerHeight }}
            onScroll={handleScroll}
        >
            <div style={{ height: totalHeight, position: 'relative' }}>
                <div
                    style={{
                        transform: `translateY(${offsetY}px)`,
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                    }}
                >
                    {visibleBookmarks.map((bookmark, index) => (
                        <div
                            key={bookmark.id}
                            style={{
                                minHeight: itemHeight,
                                position: 'absolute',
                                top: (visibleRange.start + index) * itemHeight - offsetY,
                                left: 0,
                                right: 0,
                            }}
                            className="p-1"
                        >
                            <BookmarkItem
                                bookmark={bookmark}
                                isSelected={selectedIds.has(bookmark.id)}
                                onToggleSelect={onToggleSelect}
                                onMoveClick={onMoveClick}
                                onDeleteClick={onDeleteClick}
                                onUpdateBookmark={onUpdateBookmark}
                                appState={appState}
                                proposedBookmark={processedMap?.get(bookmark.url)}
                                onRevertProposed={onRevertProposed}
                                onDragStart={onDragStart}
                            />
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

const BookmarkList: React.FC<BookmarkListProps> = ({
    bookmarks, folderName, noBookmarksMessage = 'No bookmarks to display.',
    processedBookmarks, onUpdateProposedBookmark, onRevertProposedBookmark
}) => {
    const {
        folders, handleMoveBookmark, handleBulkMoveBookmarks,
        handleDeleteBookmarks, handleAddBookmark, handleUpdateBookmark,
        appState, selectedFolderId
    } = useApp();

    // UI state
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [movingBookmarks, setMovingBookmarks] = useState<Bookmark[] | null>(null);
    const [isAddingBookmark, setIsAddingBookmark] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newUrl, setNewUrl] = useState('');
    const [newTags, setNewTags] = useState('');

    // Filtering & Sorting
    const [confidenceFilter, setConfidenceFilter] = useState<ConfidenceFilter>('all');
    const [selectedTag, setSelectedTag] = useState<string>('all');
    const [sortOption, setSortOption] = useState<SortOption>('default');

    // Dynamic container height measurement
    const containerRef = useRef<HTMLDivElement>(null);
    const [containerHeight, setContainerHeight] = useState<number>(600);

    useEffect(() => {
        const updateHeight = () => {
            if (containerRef.current) {
                const rect = containerRef.current.getBoundingClientRect();
                if (rect.height > 100) {
                    setContainerHeight(rect.height);
                }
            }
        };

        updateHeight();
        const observer = new ResizeObserver(updateHeight);
        if (containerRef.current) observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);

    // Unique tags for tag filter
    const allTags = useMemo(() => {
        const tagMap = new Map<string, number>();
        bookmarks.forEach(b => {
            (b.tags || []).forEach(t => {
                tagMap.set(t, (tagMap.get(t) || 0) + 1);
            });
        });
        return Array.from(tagMap.entries()).sort((a, b) => b[1] - a[1]);
    }, [bookmarks]);

    // Fast lookup for processed proposals in REVIEW mode
    const processedMap = useMemo(() => {
        if (!processedBookmarks || processedBookmarks.length === 0) return undefined;
        return new Map<string, CategorizedBookmark>(processedBookmarks.map(pb => [pb.url, pb]));
    }, [processedBookmarks]);

    // Filter & Sort
    const filteredAndSortedBookmarks = useMemo(() => {
        let list = [...bookmarks];

        // Tag filter
        if (selectedTag !== 'all') {
            list = list.filter(b => (b.tags || []).includes(selectedTag));
        }

        // Confidence filter
        if (confidenceFilter !== 'all') {
            list = list.filter(b => {
                const conf = (processedMap?.get(b.url) || (b as CategorizedBookmark)).confidence ?? 100;
                if (confidenceFilter === 'high') return conf >= 90;
                if (confidenceFilter === 'medium') return conf >= 70 && conf < 90;
                if (confidenceFilter === 'low') return conf < 70;
                return true;
            });
        }

        // Sorting
        switch (sortOption) {
            case 'title-asc':
                list.sort((a, b) => a.title.localeCompare(b.title));
                break;
            case 'title-desc':
                list.sort((a, b) => b.title.localeCompare(a.title));
                break;
            case 'domain':
                list.sort((a, b) => {
                    try {
                        const hostA = new URL(a.url).hostname;
                        const hostB = new URL(b.url).hostname;
                        return hostA.localeCompare(hostB);
                    } catch {
                        return 0;
                    }
                });
                break;
            case 'confidence':
                list.sort((a, b) => {
                    const confA = (processedMap?.get(a.url) || (a as CategorizedBookmark)).confidence ?? 0;
                    const confB = (processedMap?.get(b.url) || (b as CategorizedBookmark)).confidence ?? 0;
                    return confB - confA;
                });
                break;
            case 'tags':
                list.sort((a, b) => (b.tags?.length || 0) - (a.tags?.length || 0));
                break;
            default:
                break;
        }

        return list;
    }, [bookmarks, selectedTag, confidenceFilter, sortOption, processedMap]);

    // Multi-select handlers
    const handleToggleSelect = useCallback((id: string) => {
        setSelectedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    }, []);

    const handleSelectAll = useCallback(() => {
        if (selectedIds.size === filteredAndSortedBookmarks.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredAndSortedBookmarks.map(b => b.id)));
        }
    }, [selectedIds.size, filteredAndSortedBookmarks]);

    const handleClearSelection = useCallback(() => {
        setSelectedIds(new Set());
    }, []);

    // Drag start
    const handleDragStart = useCallback((e: React.DragEvent, id: string) => {
        const ids = selectedIds.has(id) ? Array.from(selectedIds) : [id];
        e.dataTransfer.setData('application/json', JSON.stringify(ids));
        e.dataTransfer.setData('text/plain', id);
    }, [selectedIds]);

    // Bookmark creation
    const handleCreateNewBookmark = async () => {
        if (!newTitle.trim() || !newUrl.trim()) return;
        const parsedTags = newTags
            .split(',')
            .map(t => t.trim())
            .filter(Boolean);

        await handleAddBookmark({
            title: newTitle.trim(),
            url: newUrl.trim(),
            tags: parsedTags,
            parentId: selectedFolderId === 'root' ? null : selectedFolderId
        });

        setNewTitle('');
        setNewUrl('');
        setNewTags('');
        setIsAddingBookmark(false);
    };

    // Single / Bulk Move
    const handleConfirmMove = async (targetFolderId: string | 'root') => {
        if (movingBookmarks && movingBookmarks.length > 0) {
            if (movingBookmarks.length === 1) {
                await handleMoveBookmark(movingBookmarks[0].id, targetFolderId);
            } else {
                await handleBulkMoveBookmarks(movingBookmarks.map(b => b.id), targetFolderId);
            }
            setSelectedIds(new Set());
            setMovingBookmarks(null);
        }
    };

    // Delete single
    const handleDeleteSingle = async (id: string) => {
        const bm = bookmarks.find(b => b.id === id);
        if (window.confirm(`Delete bookmark "${bm?.title || 'this bookmark'}"?`)) {
            await handleDeleteBookmarks([id]);
            setSelectedIds(prev => {
                const next = new Set(prev);
                next.delete(id);
                return next;
            });
        }
    };

    // Bulk delete
    const handleDeleteBulk = async () => {
        if (selectedIds.size === 0) return;
        if (window.confirm(`Delete ${selectedIds.size} selected bookmark${selectedIds.size > 1 ? 's' : ''}?`)) {
            await handleDeleteBookmarks(Array.from(selectedIds));
            setSelectedIds(new Set());
        }
    };

    const isAllSelected = filteredAndSortedBookmarks.length > 0 && selectedIds.size === filteredAndSortedBookmarks.length;
    const isVirtual = filteredAndSortedBookmarks.length > 60;
    const itemHeight = appState === AppState.REVIEW ? 128 : 100;

    return (
        <div className="flex-1 bg-[#232731] flex flex-col min-w-0 h-full relative">
            {/* Top Toolbar */}
            <div className="p-3.5 border-b border-white/5 bg-[#1b1f27] space-y-2 flex-shrink-0">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2.5">
                        <OpenBookIcon className="w-4 h-4 text-sky-400" />
                        <h2 className="text-base font-bold text-white tracking-tight truncate max-w-[280px]">
                            {folderName}
                        </h2>
                        <span className="text-[10px] font-mono bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">
                            {filteredAndSortedBookmarks.length}
                        </span>
                    </div>

                    <div className="flex items-center space-x-2">
                        <button
                            onClick={() => setIsAddingBookmark(!isAddingBookmark)}
                            className="flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors shadow-sm"
                        >
                            <PlusIcon className="w-3.5 h-3.5" />
                            <span>Add Bookmark</span>
                        </button>
                    </div>
                </div>

                {/* Filter & Sort Controls */}
                <div className="flex items-center justify-between flex-wrap gap-2 pt-1 border-t border-white/5 text-xs">
                    <div className="flex items-center space-x-2">
                        {/* Select All Checkbox */}
                        <label className="flex items-center space-x-1.5 text-gray-400 hover:text-white cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={isAllSelected}
                                onChange={handleSelectAll}
                                className="w-3.5 h-3.5 rounded border-gray-600 bg-gray-800 text-emerald-500 focus:ring-0 cursor-pointer"
                            />
                            <span className="text-[11px]">Select All</span>
                        </label>

                        {/* Tag Filter */}
                        {allTags.length > 0 && (
                            <select
                                value={selectedTag}
                                onChange={(e) => setSelectedTag(e.target.value)}
                                className="bg-gray-800 text-gray-300 border border-gray-700 rounded px-2 py-1 text-[11px] focus:outline-none focus:border-emerald-500"
                            >
                                <option value="all">All Tags ({allTags.length})</option>
                                {allTags.map(([tag, count]) => (
                                    <option key={tag} value={tag}>{tag} ({count})</option>
                                ))}
                            </select>
                        )}

                        {/* Confidence Filter */}
                        <select
                            value={confidenceFilter}
                            onChange={(e) => setConfidenceFilter(e.target.value as ConfidenceFilter)}
                            className="bg-gray-800 text-gray-300 border border-gray-700 rounded px-2 py-1 text-[11px] focus:outline-none focus:border-emerald-500"
                        >
                            <option value="all">All Confidence</option>
                            <option value="high">High (≥90%)</option>
                            <option value="medium">Medium (70-89%)</option>
                            <option value="low">Low (&lt;70%)</option>
                        </select>
                    </div>

                    {/* Sort Dropdown */}
                    <div className="flex items-center space-x-1.5">
                        <span className="text-[11px] text-gray-500">Sort:</span>
                        <select
                            value={sortOption}
                            onChange={(e) => setSortOption(e.target.value as SortOption)}
                            className="bg-gray-800 text-gray-300 border border-gray-700 rounded px-2 py-1 text-[11px] focus:outline-none focus:border-emerald-500"
                        >
                            <option value="default">Default</option>
                            <option value="title-asc">Title (A → Z)</option>
                            <option value="title-desc">Title (Z → A)</option>
                            <option value="domain">Domain (A → Z)</option>
                            <option value="confidence">Confidence (High → Low)</option>
                            <option value="tags">Tag Count</option>
                        </select>
                    </div>
                </div>

                {/* Inline Add Bookmark Card */}
                {isAddingBookmark && (
                    <div className="p-3 bg-gray-900/90 rounded-xl border border-emerald-500/40 space-y-2 mt-2">
                        <div className="flex items-center justify-between pb-1">
                            <span className="text-xs font-bold text-emerald-400">Add New Bookmark</span>
                            <button
                                onClick={() => setIsAddingBookmark(false)}
                                className="text-gray-500 hover:text-white"
                            >
                                <XIcon className="w-3.5 h-3.5" />
                            </button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            <input
                                type="text"
                                placeholder="Bookmark Title *"
                                value={newTitle}
                                onChange={(e) => setNewTitle(e.target.value)}
                                className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                            />
                            <input
                                type="text"
                                placeholder="https://example.com *"
                                value={newUrl}
                                onChange={(e) => setNewUrl(e.target.value)}
                                className="bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white placeholder-gray-500 font-mono focus:outline-none focus:border-emerald-500"
                            />
                        </div>
                        <input
                            type="text"
                            placeholder="Tags (comma-separated, e.g. frontend, react, design)"
                            value={newTags}
                            onChange={(e) => setNewTags(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-700 rounded px-2 py-1 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                        />
                        <div className="flex justify-end space-x-2 pt-1">
                            <button
                                onClick={() => setIsAddingBookmark(false)}
                                className="px-3 py-1 text-xs text-gray-400 hover:text-white rounded"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleCreateNewBookmark}
                                className="px-3 py-1 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded transition-colors"
                            >
                                Save Bookmark
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* List Container with ResizeObserver */}
            <div ref={containerRef} className="flex-1 min-h-0 flex flex-col relative overflow-hidden">
                {filteredAndSortedBookmarks.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center p-8">
                        <div className="text-center text-gray-500 space-y-1">
                            <OpenBookIcon className="w-8 h-8 mx-auto opacity-30 mb-2" />
                            <p className="text-sm font-medium">{noBookmarksMessage}</p>
                            <p className="text-xs text-gray-600">Add bookmarks or import a file to start organizing.</p>
                        </div>
                    </div>
                ) : isVirtual ? (
                    <VirtualizedBookmarkList
                        bookmarks={filteredAndSortedBookmarks}
                        itemHeight={itemHeight}
                        containerHeight={containerHeight}
                        selectedIds={selectedIds}
                        onToggleSelect={handleToggleSelect}
                        onMoveClick={(bm) => setMovingBookmarks([bm])}
                        onDeleteClick={handleDeleteSingle}
                        onUpdateBookmark={handleUpdateBookmark}
                        appState={appState}
                        processedMap={processedMap}
                        onRevertProposed={onRevertProposedBookmark}
                        onDragStart={handleDragStart}
                    />
                ) : (
                    <div className="p-3 space-y-2 overflow-y-auto custom-scrollbar flex-1">
                        {filteredAndSortedBookmarks.map(bm => (
                            <BookmarkItem
                                key={bm.id}
                                bookmark={bm}
                                isSelected={selectedIds.has(bm.id)}
                                onToggleSelect={handleToggleSelect}
                                onMoveClick={(b) => setMovingBookmarks([b])}
                                onDeleteClick={handleDeleteSingle}
                                onUpdateBookmark={handleUpdateBookmark}
                                appState={appState}
                                proposedBookmark={processedMap?.get(bm.url)}
                                onRevertProposed={onRevertProposedBookmark}
                                onDragStart={handleDragStart}
                            />
                        ))}
                    </div>
                )}
            </div>

            {/* Floating Bulk Action Bar */}
            {selectedIds.size > 0 && (
                <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-gray-900/95 border border-emerald-500/40 rounded-xl px-4 py-2.5 shadow-2xl flex items-center space-x-3 text-xs backdrop-blur-md animate-in fade-in slide-in-from-bottom-2 duration-150">
                    <span className="font-semibold text-emerald-400">
                        {selectedIds.size} selected
                    </span>
                    <span className="text-gray-600">|</span>
                    <button
                        onClick={() => {
                            const selectedItems = bookmarks.filter(b => selectedIds.has(b.id));
                            setMovingBookmarks(selectedItems);
                        }}
                        className="flex items-center space-x-1 text-gray-200 hover:text-white px-2 py-1 rounded bg-white/5 hover:bg-white/10 transition-colors"
                    >
                        <MoveIcon className="w-3.5 h-3.5" />
                        <span>Move to Folder</span>
                    </button>
                    <button
                        onClick={handleDeleteBulk}
                        className="flex items-center space-x-1 text-red-400 hover:text-red-300 px-2 py-1 rounded bg-red-500/10 hover:bg-red-500/20 transition-colors"
                    >
                        <TrashIcon className="w-3.5 h-3.5" />
                        <span>Delete</span>
                    </button>
                    <button
                        onClick={handleClearSelection}
                        className="text-gray-400 hover:text-gray-300 px-1.5 py-1 text-[11px]"
                    >
                        Clear
                    </button>
                </div>
            )}

            {/* Move Bookmark Modal (Single or Bulk) */}
            {movingBookmarks && movingBookmarks.length > 0 && (
                <MoveBookmarkModal
                    isOpen={!!movingBookmarks}
                    onClose={() => setMovingBookmarks(null)}
                    bookmark={movingBookmarks.length === 1 ? movingBookmarks[0] : null}
                    bookmarkIds={movingBookmarks.map(b => b.id)}
                    folders={folders}
                    onConfirm={handleConfirmMove}
                />
            )}
        </div>
    );
};

export default React.memo(BookmarkList);
