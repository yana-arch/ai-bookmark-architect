import React, { useState } from 'react';
import { CopyIcon, LinkIcon, ShieldCheckIcon, TrashIcon, XIcon } from '@/src/components/ui/Icons';
import { BrokenLinkCheckState, type DuplicateStats, type Bookmark } from '@/types';

interface HealthTabProps {
    duplicateStats: DuplicateStats;
    onCleanDuplicates: () => void;
    brokenLinkCheckState: BrokenLinkCheckState;
    brokenLinkCheckProgress: { current: number; total: number };
    onStartBrokenLinkCheck: () => void;
    onCancelBrokenLinkCheck?: () => void;
    brokenLinks?: Bookmark[];
    onCleanBrokenLinks?: () => void;
}

export const HealthTab: React.FC<HealthTabProps> = ({
    duplicateStats,
    onCleanDuplicates,
    brokenLinkCheckState,
    brokenLinkCheckProgress,
    onStartBrokenLinkCheck,
    onCancelBrokenLinkCheck,
    brokenLinks = [],
    onCleanBrokenLinks
}) => {
    const [showBrokenLinksList, setShowBrokenLinksList] = useState(true);
    const isChecking = brokenLinkCheckState === BrokenLinkCheckState.CHECKING;
    const progressPercent = brokenLinkCheckProgress.total > 0
        ? Math.round((brokenLinkCheckProgress.current / brokenLinkCheckProgress.total) * 100)
        : 0;

    const topDuplicateHosts = Object.entries(duplicateStats.byHost || {})
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5);

    return (
        <div className="space-y-8 animate-slideIn pb-10">
            <header className="flex items-center space-x-3 mb-6">
                <div className="p-2.5 bg-emerald-500/10 rounded-xl border border-emerald-500/20">
                    <ShieldCheckIcon className="w-6 h-6 text-emerald-400" />
                </div>
                <div>
                    <h2 className="text-xl font-bold text-white tracking-tight uppercase">Database Health & Diagnostics</h2>
                    <p className="text-xs text-gray-500 font-mono">DETECT & REMEDIATE DUPLICATES AND UNREACHABLE LINKS</p>
                </div>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Duplicate Detector */}
                <div className="bg-[#121418] border border-white/10 p-6 rounded-2xl flex flex-col justify-between relative overflow-hidden shadow-xl">
                    <div>
                        <div className="flex items-center space-x-3 mb-4">
                            <div className="p-3 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                                <CopyIcon className="w-6 h-6" />
                            </div>
                            <div>
                                <h4 className="text-base font-bold text-white">Duplicate Detector</h4>
                                <p className="text-xs text-gray-400">Identified {duplicateStats.count} duplicate bookmarks</p>
                            </div>
                        </div>

                        {topDuplicateHosts.length > 0 ? (
                            <div className="mb-6 space-y-1.5 bg-black/20 p-3 rounded-xl border border-white/5">
                                <span className="text-[10px] font-mono text-gray-500 uppercase tracking-wider block mb-1">Top Duplicate Domains</span>
                                {topDuplicateHosts.map(([host, count]) => (
                                    <div key={host} className="flex justify-between items-center text-xs">
                                        <span className="text-gray-300 font-mono truncate max-w-[200px]">{host}</span>
                                        <span className="text-amber-400 font-mono text-[11px] bg-amber-500/10 px-1.5 py-0.5 rounded">{count} dupes</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-gray-500 mb-6 font-mono">No duplicate URLs detected across your library.</p>
                        )}
                    </div>

                    <button 
                        onClick={onCleanDuplicates}
                        disabled={duplicateStats.count === 0}
                        className="w-full py-3 bg-amber-600 hover:bg-amber-500 disabled:opacity-30 disabled:hover:bg-amber-600 text-white text-xs font-semibold rounded-xl transition-all shadow-lg shadow-amber-600/20 active:scale-95 flex items-center justify-center space-x-2"
                    >
                        <TrashIcon className="w-4 h-4" />
                        <span>Purge Duplicates ({duplicateStats.count})</span>
                    </button>
                </div>

                {/* Broken Link Scanner */}
                <div className="bg-[#121418] border border-white/10 p-6 rounded-2xl flex flex-col justify-between relative overflow-hidden shadow-xl">
                    <div>
                        <div className="flex items-center space-x-3 mb-4">
                            <div className="p-3 bg-rose-500/10 text-rose-400 rounded-xl border border-rose-500/20">
                                <LinkIcon className="w-6 h-6" />
                            </div>
                            <div>
                                <h4 className="text-base font-bold text-white">Link Validator</h4>
                                <p className="text-xs text-gray-400">
                                    {isChecking 
                                        ? `Scanning: ${brokenLinkCheckProgress.current}/${brokenLinkCheckProgress.total} (${progressPercent}%)` 
                                        : `Found ${brokenLinks.length} unreachable links`}
                                </p>
                            </div>
                        </div>

                        {isChecking ? (
                            <div className="mb-6 space-y-2">
                                <div className="w-full bg-gray-800 rounded-full h-2 overflow-hidden">
                                    <div 
                                        className="bg-rose-500 h-2 rounded-full transition-all duration-300"
                                        style={{ width: `${progressPercent}%` }}
                                    />
                                </div>
                                <div className="flex justify-between text-xs text-gray-400 font-mono">
                                    <span>Pinging URLs...</span>
                                    <span>{progressPercent}%</span>
                                </div>
                            </div>
                        ) : (
                            <p className="text-xs text-gray-400 mb-6">
                                Ping bookmark URLs to identify offline websites, expired domains, and dead links.
                            </p>
                        )}
                    </div>

                    <div className="flex space-x-3">
                        {isChecking ? (
                            <button 
                                onClick={onCancelBrokenLinkCheck}
                                className="w-full py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-semibold rounded-xl transition-all border border-white/10"
                            >
                                Cancel Diagnostic Scan
                            </button>
                        ) : (
                            <button 
                                onClick={onStartBrokenLinkCheck}
                                className="w-full py-3 bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold rounded-xl transition-all shadow-lg shadow-rose-600/20 active:scale-95"
                            >
                                Start Link Diagnostic Scan
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Broken Links Remediation List */}
            {brokenLinks.length > 0 && (
                <div className="bg-[#121418] border border-rose-500/20 p-6 rounded-2xl shadow-xl">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center space-x-2">
                            <span className="text-sm font-bold text-white uppercase tracking-wider">Unreachable Links Detected</span>
                            <span className="text-xs font-mono bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded-full">{brokenLinks.length}</span>
                        </div>
                        <div className="flex items-center space-x-3">
                            <button
                                onClick={() => setShowBrokenLinksList(!showBrokenLinksList)}
                                className="text-xs text-gray-400 hover:text-white transition-colors"
                            >
                                {showBrokenLinksList ? 'Hide List' : 'Show List'}
                            </button>
                            {onCleanBrokenLinks && (
                                <button
                                    onClick={onCleanBrokenLinks}
                                    className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg transition-all shadow-md active:scale-95"
                                >
                                    Remove Broken Links ({brokenLinks.length})
                                </button>
                            )}
                        </div>
                    </div>

                    {showBrokenLinksList && (
                        <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                            {brokenLinks.map((bm) => (
                                <div key={bm.id} className="p-2.5 bg-black/20 rounded-lg border border-white/5 flex items-center justify-between text-xs">
                                    <div className="truncate pr-4 flex-1">
                                        <div className="text-gray-200 font-medium truncate">{bm.title}</div>
                                        <div className="text-gray-500 font-mono text-[11px] truncate">{bm.url}</div>
                                    </div>
                                    <span className="text-rose-400 font-mono text-[10px] bg-rose-500/10 px-2 py-0.5 rounded shrink-0">Unreachable</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            <div className="p-4 bg-sky-500/5 border border-sky-500/20 rounded-xl text-xs text-gray-400 flex items-start space-x-3">
                <span className="text-sky-400 font-bold text-sm">ℹ</span>
                <p>
                    <strong className="text-gray-300">Browser Security Notice (CORS):</strong> Link validation performs lightweight browser-side checks. It reliably catches DNS resolution failures and offline domains. HTTP 404/500 errors on CORS-protected servers may appear unreachable. Please inspect links before purging.
                </p>
            </div>
        </div>
    );
};
