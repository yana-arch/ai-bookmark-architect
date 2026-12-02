import React, { useCallback } from 'react';
import type { Bookmark } from '@/types';
import { parseHTMLBookmarks, parseCSVBookmarks } from '@/src/services/bookmarkParser';
import { UploadIcon } from '@/src/components/ui/Icons';

interface FileDropzoneProps {
    onFileLoaded: (fileName: string, bookmarks: Bookmark[]) => void;
    onLoadSample?: () => void;
}

const FileDropzone: React.FC<FileDropzoneProps> = ({ onFileLoaded, onLoadSample }) => {
    const handleFile = useCallback((file: File) => {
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
                        parsedBookmarks = Array.isArray(raw) ? raw : (raw.bookmarks || []);
                    }
                    onFileLoaded(file.name, parsedBookmarks);
                } catch (err: any) {
                    console.error('Failed to parse dropped bookmarks file:', err);
                }
            }
        };
        reader.readAsText(file);
    }, [onFileLoaded]);

    const onDrop = useCallback((event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        if (event.dataTransfer.files && event.dataTransfer.files.length > 0) {
            handleFile(event.dataTransfer.files[0]);
            event.dataTransfer.clearData();
        }
    }, [handleFile]);

    const onDragOver = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
    };

    const onFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        if (event.target.files && event.target.files.length > 0) {
            handleFile(event.target.files[0]);
        }
    };

    return (
        <div 
            onDrop={onDrop} 
            onDragOver={onDragOver}
            className="flex-1 flex flex-col items-center justify-center m-6 border-2 border-dashed border-white/10 hover:border-emerald-500/50 rounded-2xl text-center p-12 bg-[#121418]/50 transition-colors duration-300"
        >
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mb-6">
                <UploadIcon className="w-8 h-8 text-emerald-400" />
            </div>
            <h2 className="text-2xl font-bold text-white mb-2 tracking-tight">Import Your Bookmarks</h2>
            <p className="text-sm text-gray-400 mb-8 max-w-md">
                Drag and drop your exported <code className="text-emerald-400 font-mono">.html</code>, <code className="text-emerald-400 font-mono">.csv</code>, or <code className="text-emerald-400 font-mono">.json</code> bookmarks file here, or click to browse.
            </p>
            <div className="flex items-center space-x-4">
                <input 
                    type="file" 
                    id="file-upload" 
                    className="hidden" 
                    accept=".html,.csv,.json"
                    onChange={onFileChange} 
                />
                <label 
                    htmlFor="file-upload"
                    className="bg-emerald-500 hover:bg-emerald-600 text-black font-semibold text-sm py-2.5 px-6 rounded-lg cursor-pointer transition-colors shadow-lg shadow-emerald-500/20"
                >
                    Browse File
                </label>
                {onLoadSample && (
                    <button
                        onClick={onLoadSample}
                        className="bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white font-medium text-sm py-2.5 px-6 rounded-lg border border-white/10 transition-colors"
                    >
                        Load Sample Bookmarks
                    </button>
                )}
            </div>
            <p className="text-xs text-gray-500 mt-8 font-mono">
                Your bookmarks are processed and stored locally in your browser's IndexedDB.
            </p>
        </div>
    );
};

export default FileDropzone;
