import React from 'react';
import type { Bookmark } from '@/types';
import { FileIcon, WarningIcon } from '@/src/components/ui/Icons';

interface ImportPreviewProps {
  bookmarks: Bookmark[];
  duplicates: number;
  invalidUrls: number;
  onConfirm: () => void;
  onCancel: () => void;
  isProcessing?: boolean;
}

const ImportPreview: React.FC<ImportPreviewProps> = ({
    bookmarks,
    duplicates,
    invalidUrls,
    onConfirm,
    onCancel,
    isProcessing = false
}) => {
    const totalBookmarks: number = bookmarks.length;
    const validBookmarks: number = totalBookmarks - invalidUrls;
    const newBookmarks: number = validBookmarks - duplicates;

    const getHostname = (url: string): string => {
        try {
            return new URL(url).hostname;
        } catch {
            return 'invalid_url';
        }
    };

    // Group by domain for preview
    const domainStats = bookmarks.reduce((acc, bm) => {
        const domain = getHostname(bm.url);
        acc[domain] = (acc[domain] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    const topDomains = Object.entries(domainStats)
        .sort(([, a]: [string, number], [, b]: [string, number]) => b - a)
        .slice(0, 5);

    return (
        <div className="bg-[#282C34] rounded-2xl shadow-2xl p-6 w-full max-w-4xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center mb-6">
                <FileIcon className="w-6 h-6 mr-3 text-blue-400" />
                <h2 className="text-xl font-bold text-white">Import Preview</h2>
            </div>

            {/* Statistics Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-gray-800/50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-blue-400">{totalBookmarks}</div>
                    <div className="text-sm text-gray-400">Total</div>
                </div>
                <div className="bg-gray-800/50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-green-400">{validBookmarks}</div>
                    <div className="text-sm text-gray-400">Valid</div>
                </div>
                <div className="bg-gray-800/50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-yellow-400">{newBookmarks}</div>
                    <div className="text-sm text-gray-400">New</div>
                </div>
                <div className="bg-gray-800/50 rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-red-400">{duplicates}</div>
                    <div className="text-sm text-gray-400">Duplicates</div>
                </div>
            </div>

            {/* Warnings */}
            {(duplicates > 0 || invalidUrls > 0) && (
                <div className="bg-yellow-900/20 border border-yellow-600/30 rounded-lg p-4 mb-6">
                    <div className="flex items-center mb-2">
                        <WarningIcon className="w-5 h-5 mr-2 text-yellow-400" />
                        <span className="text-yellow-400 font-semibold">Warning</span>
                    </div>
                    <ul className="text-sm text-yellow-200 space-y-1">
                        {duplicates > 0 && (
                            <li>• {duplicates} duplicate bookmarks will be skipped</li>
                        )}
                        {invalidUrls > 0 && (
                            <li>• {invalidUrls} invalid URLs will be skipped</li>
                        )}
                    </ul>
                </div>
            )}

            {/* Domain Statistics */}
            <div className="mb-6">
                <h3 className="text-lg font-semibold text-white mb-3">Domain Statistics</h3>
                <div className="bg-gray-900/30 rounded-lg p-4">
                    <div className="space-y-2">
                        {topDomains.map(([domain, count]) => (
                            <div key={domain} className="flex items-center justify-between">
                                <span className="text-gray-300 font-mono text-sm truncate">{domain}</span>
                                <span className="font-semibold text-blue-400">{count}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Sample Bookmarks */}
            <div className="mb-6">
                <h3 className="text-lg font-semibold text-white mb-3">Bookmark Preview (First 10)</h3>
                <div className="bg-gray-900/30 rounded-lg p-4 max-h-64 overflow-y-auto">
                    <div className="space-y-3">
                        {bookmarks.slice(0, 10).map((bm, index) => (
                            <div key={bm.id || index} className="border border-gray-700/50 rounded p-3">
                                <div className="font-medium text-white truncate">{bm.title}</div>
                                <div className="text-sm text-gray-400 truncate">{bm.url}</div>
                                <div className="flex flex-wrap items-center gap-2 mt-2">
                                    <div className="text-xs text-gray-500">{getHostname(bm.url)}</div>
                                    {bm.tags && bm.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1">
                                            {bm.tags.map((tag, tIndex) => (
                                                <span key={tIndex} className="px-1.5 py-0.5 text-[10px] font-medium bg-blue-500/20 text-blue-300 rounded border border-blue-500/30">
                                                    {tag}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                        {bookmarks.length > 10 && (
                            <div className="text-center text-gray-500 text-sm py-2">
                                ... and {bookmarks.length - 10} other bookmarks
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-4">
                <button
                    onClick={onCancel}
                    disabled={isProcessing}
                    className="bg-gray-600 text-white font-bold py-2 px-6 rounded-lg hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    Cancel
                </button>
                <button
                    onClick={onConfirm}
                    disabled={isProcessing || validBookmarks === 0}
                    className="bg-blue-500 text-white font-bold py-2 px-6 rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    {isProcessing ? 'Processing...' : `Import ${validBookmarks} Bookmarks`}
                </button>
            </div>
        </div>
    );
};

export default ImportPreview;
