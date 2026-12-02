import React, { useState, useCallback } from 'react';
import { useAppDataContext } from '@/src/context/AppContext';
import { useFolderStats } from '@/src/hooks/useFolderStats';
import { BrokenLinkCheckState, type Folder } from '@/types';
import {
    FolderIcon, ChevronRightIcon, TrashIcon,
    SearchIcon, XIcon, DocumentDuplicateIcon, BrokenLinkIcon,
    SettingsIcon, PlusIcon, PencilIcon
} from '@/src/components/ui/Icons';
import { formatNumber } from '@/src/utils/formatUtils';

interface SidebarProps {
    selectedFolderId: string | null;
    onSelectFolder: (id: string | null) => void;
    onOpenDuplicateModal: () => void;
    onStartBrokenLinkCheck: () => void;
    brokenLinkCheckState: BrokenLinkCheckState;
    brokenLinkCheckProgress: { current: number; total: number };
    duplicateCount: number;
    onImport: () => void;
    onExport: () => void;
    searchQuery?: string;
    onSearchChange?: (query: string) => void;
}

const FolderItem: React.FC<{
    folder: Folder;
    level: number;
    selectedFolderId: string | null;
    onSelectFolder: (id: string | null) => void;
    onRenameFolder: (id: string, newName: string) => Promise<void>;
    onDeleteFolder: (id: string) => Promise<void>;
    onCreateSubfolder: (name: string, parentId: string) => Promise<void>;
    onMoveBookmark: (id: string, targetFolderId: string) => Promise<void>;
    onBulkMoveBookmarks: (ids: string[], targetFolderId: string) => Promise<void>;
}> = ({
    folder, level, selectedFolderId, onSelectFolder,
    onRenameFolder, onDeleteFolder, onCreateSubfolder,
    onMoveBookmark, onBulkMoveBookmarks
}) => {
    const [isOpen, setIsOpen] = useState(true);
    const [isRenaming, setIsRenaming] = useState(false);
    const [renameValue, setRenameValue] = useState(folder.name);
    const [isAddingSub, setIsAddingSub] = useState(false);
    const [subfolderName, setSubfolderName] = useState('');
    const [isDragOver, setIsDragOver] = useState(false);

    const isSelected = selectedFolderId === folder.id;
    const subFolders = (folder.children || []).filter((c): c is Folder => !('url' in c));

    const handleSaveRename = async () => {
        if (renameValue.trim() && renameValue.trim() !== folder.name) {
            await onRenameFolder(folder.id, renameValue.trim());
        }
        setIsRenaming(false);
    };

    const handleCreateSub = async () => {
        if (subfolderName.trim()) {
            await onCreateSubfolder(subfolderName.trim(), folder.id);
            setSubfolderName('');
            setIsAddingSub(false);
            setIsOpen(true);
        }
    };

    const handleDelete = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (window.confirm(`Delete folder "${folder.name}" and all its contents?`)) {
            await onDeleteFolder(folder.id);
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
    };

    const handleDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragOver(false);
        try {
            const json = e.dataTransfer.getData('application/json');
            if (json) {
                const ids = JSON.parse(json);
                if (Array.isArray(ids) && ids.length > 0) {
                    await onBulkMoveBookmarks(ids, folder.id);
                    return;
                }
            }
            const id = e.dataTransfer.getData('text/plain');
            if (id) {
                await onMoveBookmark(id, folder.id);
            }
        } catch (err) {
            console.error('Failed to move bookmark via drop', err);
        }
    };

    return (
        <div>
            <div
                onClick={() => onSelectFolder(folder.id)}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`group flex items-center p-2 rounded-lg cursor-pointer transition-all duration-150 relative ${
                    isDragOver
                        ? 'bg-emerald-500/30 ring-2 ring-emerald-500 text-emerald-300'
                        : isSelected
                            ? 'bg-emerald-500/20 text-emerald-400 font-semibold'
                            : 'hover:bg-gray-700/50 text-gray-300 hover:text-white'
                }`}
                style={{ paddingLeft: `${level * 1.25 + 0.5}rem` }}
            >
                <ChevronRightIcon
                    className={`w-3.5 h-3.5 mr-1.5 text-gray-500 hover:text-gray-300 flex-shrink-0 transition-transform ${
                        isOpen ? 'rotate-90' : ''
                    }`}
                    onClick={(e) => {
                        e.stopPropagation();
                        setIsOpen(!isOpen);
                    }}
                />
                <FolderIcon className="w-4 h-4 mr-2 text-yellow-500 flex-shrink-0" />

                {isRenaming ? (
                    <div className="flex-1 flex items-center space-x-1" onClick={(e) => e.stopPropagation()}>
                        <input
                            type="text"
                            value={renameValue}
                            onChange={(e) => setRenameValue(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') handleSaveRename();
                                if (e.key === 'Escape') setIsRenaming(false);
                            }}
                            autoFocus
                            className="w-full bg-gray-900 border border-emerald-500/50 rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
                        />
                        <button
                            onClick={handleSaveRename}
                            className="text-xs text-emerald-400 hover:text-emerald-300 px-1 font-bold"
                        >
                            ✓
                        </button>
                        <button
                            onClick={() => setIsRenaming(false)}
                            className="text-xs text-gray-500 hover:text-gray-400 px-1"
                        >
                            ✕
                        </button>
                    </div>
                ) : (
                    <span className="truncate text-xs font-medium flex-1">{folder.name}</span>
                )}

                {/* Count Badge */}
                {!isRenaming && typeof folder.bookmarkCount !== 'undefined' && (
                    <span className="ml-1 text-[10px] font-mono bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded group-hover:opacity-0 transition-opacity">
                        {formatNumber(folder.bookmarkCount)}
                    </span>
                )}

                {/* Action icons on hover */}
                {!isRenaming && (
                    <div
                        className="absolute right-2 opacity-0 group-hover:opacity-100 flex items-center space-x-1 bg-gray-800/90 px-1 py-0.5 rounded shadow transition-opacity"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button
                            onClick={() => setIsAddingSub(true)}
                            title="Add subfolder"
                            className="text-gray-400 hover:text-emerald-400 p-0.5"
                        >
                            <PlusIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={() => {
                                setRenameValue(folder.name);
                                setIsRenaming(true);
                            }}
                            title="Rename folder"
                            className="text-gray-400 hover:text-sky-400 p-0.5"
                        >
                            <PencilIcon className="w-3.5 h-3.5" />
                        </button>
                        <button
                            onClick={handleDelete}
                            title="Delete folder"
                            className="text-gray-400 hover:text-red-400 p-0.5"
                        >
                            <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                    </div>
                )}
            </div>

            {/* Inline Subfolder creation */}
            {isAddingSub && (
                <div
                    className="flex items-center space-x-1 p-1.5 pl-6 bg-gray-900/60 rounded-lg my-1 border border-emerald-500/30"
                    style={{ marginLeft: `${level * 1.25 + 1}rem` }}
                >
                    <FolderIcon className="w-3.5 h-3.5 text-yellow-500 flex-shrink-0" />
                    <input
                        type="text"
                        placeholder="Subfolder name..."
                        value={subfolderName}
                        onChange={(e) => setSubfolderName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCreateSub();
                            if (e.key === 'Escape') setIsAddingSub(false);
                        }}
                        autoFocus
                        className="w-full bg-gray-800 border border-gray-600 rounded px-1.5 py-0.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                        onClick={handleCreateSub}
                        className="text-xs text-emerald-400 hover:text-emerald-300 px-1 font-bold"
                    >
                        ✓
                    </button>
                    <button
                        onClick={() => setIsAddingSub(false)}
                        className="text-xs text-gray-500 hover:text-gray-400 px-1"
                    >
                        ✕
                    </button>
                </div>
            )}

            {isOpen && subFolders.length > 0 && (
                <div className="mt-0.5 space-y-0.5">
                    {subFolders.map(subFolder => (
                        <FolderItem
                            key={subFolder.id}
                            folder={subFolder}
                            level={level + 1}
                            selectedFolderId={selectedFolderId}
                            onSelectFolder={onSelectFolder}
                            onRenameFolder={onRenameFolder}
                            onDeleteFolder={onDeleteFolder}
                            onCreateSubfolder={onCreateSubfolder}
                            onMoveBookmark={onMoveBookmark}
                            onBulkMoveBookmarks={onBulkMoveBookmarks}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

const Sidebar: React.FC<SidebarProps> = ({
    selectedFolderId, onSelectFolder, onOpenDuplicateModal,
    onStartBrokenLinkCheck, brokenLinkCheckState, brokenLinkCheckProgress,
    duplicateCount, onImport, onExport,
    searchQuery = '', onSearchChange
}) => {
    const {
        bookmarks, folders, handleClearData,
        handleCreateFolder, handleRenameFolder, handleDeleteFolder,
        handleMoveBookmark, handleBulkMoveBookmarks
    } = useAppDataContext();
    const { foldersWithCounts } = useFolderStats(folders);

    const [isCreatingRootFolder, setIsCreatingRootFolder] = useState(false);
    const [newFolderName, setNewFolderName] = useState('');
    const [isRootDragOver, setIsRootDragOver] = useState(false);

    const isCheckingLinks = brokenLinkCheckState === BrokenLinkCheckState.CHECKING;

    const handleCreateRoot = useCallback(async () => {
        if (newFolderName.trim()) {
            await handleCreateFolder(newFolderName.trim(), null);
            setNewFolderName('');
            setIsCreatingRootFolder(false);
        }
    }, [newFolderName, handleCreateFolder]);

    const handleRootDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsRootDragOver(true);
    };

    const handleRootDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsRootDragOver(false);
    };

    const handleRootDrop = async (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsRootDragOver(false);
        try {
            const json = e.dataTransfer.getData('application/json');
            if (json) {
                const ids = JSON.parse(json);
                if (Array.isArray(ids) && ids.length > 0) {
                    await handleBulkMoveBookmarks(ids, 'root');
                    return;
                }
            }
            const id = e.dataTransfer.getData('text/plain');
            if (id) {
                await handleMoveBookmark(id, 'root');
            }
        } catch (err) {
            console.error('Failed to move bookmark to root via drop', err);
        }
    };

    return (
        <aside className="w-72 bg-[#1e222b] p-3 flex-shrink-0 flex flex-col border-r border-white/5">
            <div className="flex items-center justify-between mb-3 px-1">
                <h2 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Folders</h2>
                <div className="flex items-center space-x-2">
                    <button
                        onClick={() => setIsCreatingRootFolder(true)}
                        className="text-gray-400 hover:text-emerald-400 p-1 rounded hover:bg-white/5 transition-colors"
                        title="New Folder"
                    >
                        <PlusIcon className="w-4 h-4" />
                    </button>
                    <button
                        onClick={onImport}
                        className="text-gray-400 hover:text-sky-400 p-1 rounded hover:bg-white/5 transition-colors"
                        title="Data & Storage Settings"
                    >
                        <SettingsIcon className="w-4 h-4" />
                    </button>
                    <button
                        onClick={handleClearData}
                        className="text-gray-400 hover:text-red-400 p-1 rounded hover:bg-white/5 transition-colors"
                        title="Reset Library Data"
                    >
                        <TrashIcon className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Inline Root Folder Creation */}
            {isCreatingRootFolder && (
                <div className="flex items-center space-x-1.5 p-2 bg-gray-900/80 rounded-lg mb-3 border border-emerald-500/40">
                    <FolderIcon className="w-4 h-4 text-yellow-500 flex-shrink-0" />
                    <input
                        type="text"
                        placeholder="Folder name..."
                        value={newFolderName}
                        onChange={(e) => setNewFolderName(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') handleCreateRoot();
                            if (e.key === 'Escape') setIsCreatingRootFolder(false);
                        }}
                        autoFocus
                        className="w-full bg-gray-800 border border-gray-600 rounded px-2 py-1 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                        onClick={handleCreateRoot}
                        className="text-xs text-emerald-400 hover:text-emerald-300 font-bold px-1"
                    >
                        ✓
                    </button>
                    <button
                        onClick={() => setIsCreatingRootFolder(false)}
                        className="text-xs text-gray-500 hover:text-gray-400 px-1"
                    >
                        ✕
                    </button>
                </div>
            )}

            <div className="relative mb-3">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500 pointer-events-none" />
                <input
                    type="text"
                    placeholder="Search bookmarks..."
                    value={searchQuery}
                    onChange={(e) => onSearchChange?.(e.target.value)}
                    className="w-full bg-gray-900/70 border border-gray-700/60 rounded-lg pl-8 pr-7 py-1.5 text-xs text-gray-200 placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
                {searchQuery && (
                    <XIcon
                        onClick={() => onSearchChange?.('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500 hover:text-white cursor-pointer"
                    />
                )}
            </div>

            <nav className="flex-1 space-y-0.5 overflow-y-auto pr-1 custom-scrollbar">
                <div
                    onClick={() => onSelectFolder('root')}
                    onDragOver={handleRootDragOver}
                    onDragLeave={handleRootDragLeave}
                    onDrop={handleRootDrop}
                    className={`flex items-center p-2 rounded-lg cursor-pointer transition-all duration-150 ${
                        isRootDragOver
                            ? 'bg-sky-500/30 ring-2 ring-sky-400 text-sky-200'
                            : selectedFolderId === 'root'
                                ? 'bg-emerald-500/20 text-emerald-400 font-semibold'
                                : 'hover:bg-gray-700/50 text-gray-300 hover:text-white'
                    }`}
                >
                    <FolderIcon className="w-4 h-4 mr-2.5 text-sky-400 flex-shrink-0" />
                    <span className="truncate text-xs font-medium flex-1">All Bookmarks</span>
                    <span className="ml-1 text-[10px] font-mono bg-gray-800 text-gray-400 px-1.5 py-0.5 rounded">
                        {formatNumber(bookmarks.length)}
                    </span>
                </div>

                {foldersWithCounts
                    .filter((item): item is Folder => !('url' in item))
                    .map(folder => (
                        <FolderItem
                            key={folder.id}
                            folder={folder}
                            level={0}
                            selectedFolderId={selectedFolderId}
                            onSelectFolder={onSelectFolder}
                            onRenameFolder={handleRenameFolder}
                            onDeleteFolder={handleDeleteFolder}
                            onCreateSubfolder={handleCreateFolder}
                            onMoveBookmark={handleMoveBookmark}
                            onBulkMoveBookmarks={handleBulkMoveBookmarks}
                        />
                    ))}
            </nav>

            <div className="mt-auto pt-3 border-t border-gray-700/50 space-y-2">
                {duplicateCount > 0 && (
                    <button
                        onClick={onOpenDuplicateModal}
                        title="View and clean duplicate bookmarks"
                        className="w-full flex items-center justify-center text-xs bg-yellow-500/10 text-yellow-300 font-semibold py-2 px-3 rounded-lg hover:bg-yellow-500/20 border border-yellow-500/20 transition-colors"
                    >
                        <DocumentDuplicateIcon className="w-4 h-4 mr-2 flex-shrink-0" />
                        Found {formatNumber(duplicateCount)} duplicates
                    </button>
                )}
                <button
                    onClick={onStartBrokenLinkCheck}
                    disabled={isCheckingLinks}
                    className="w-full flex items-center justify-center text-xs bg-sky-500/10 text-sky-300 font-semibold py-2 px-3 rounded-lg hover:bg-sky-500/20 border border-sky-500/20 transition-colors disabled:bg-gray-800 disabled:text-gray-500 disabled:cursor-wait"
                >
                    <BrokenLinkIcon className={`w-4 h-4 mr-2 flex-shrink-0 ${isCheckingLinks ? 'animate-spin' : ''}`} />
                    {isCheckingLinks
                        ? `Checking... (${formatNumber(brokenLinkCheckProgress.current)}/${formatNumber(brokenLinkCheckProgress.total)})`
                        : 'Check Broken Links'
                    }
                </button>
            </div>
        </aside>
    );
};

export default React.memo(Sidebar);
