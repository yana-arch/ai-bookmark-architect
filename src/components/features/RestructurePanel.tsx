import React, { useMemo } from 'react';
import { useAppDataContext, useAppConfig } from '@/src/context/AppContext';
import { AppState } from '@/types';
import type { Bookmark, Folder, SmartClassifyRule, CategorizedBookmark } from '@/types';
import { WarningIcon } from '@/src/components/ui/Icons';
import { formatNumber } from '@/src/utils/formatUtils';

interface RestructurePanelProps {
    onStart: () => void;
    onStop: () => void;
    onForceStop?: () => void;
    onApply: () => void;
    onDiscard: () => void;
    onContinue: () => void;
    onOpenLogModal: () => void;
    onSuggestStructure: (source: 'tags' | 'domains') => void;
    onConfirmProposedStructure: () => void;
    proposedStructure: (Folder | Bookmark)[];
    isGeneratingStructure: boolean;
    onOpenAIConfigModal: () => void;
    onRestructureMissing: () => void;
    sessionRules: SmartClassifyRule[];
    onSessionRulesChange: (rules: SmartClassifyRule[]) => void;

    // Processing state
    progress: { current: number; total: number };
    logs: string[];
    errorDetails: string | null;
    sessionTokenUsage: { promptTokens: number; completionTokens: number; totalTokens: number };
    hasPartialResults: boolean;
    processedBookmarks?: CategorizedBookmark[];
}

const RestructurePanel: React.FC<RestructurePanelProps> = React.memo((props) => {
    const {
        onStart, onStop, onForceStop, onApply, onDiscard, onContinue, onRestructureMissing,
        onOpenLogModal, onSuggestStructure, onConfirmProposedStructure,
        proposedStructure, isGeneratingStructure,
        sessionRules, onSessionRulesChange,
        progress, logs, errorDetails, sessionTokenUsage, hasPartialResults,
        processedBookmarks
    } = props;

    const { appState, bookmarks } = useAppDataContext();
    const { aiProfiles, activeProfileId, setActiveProfileId } = useAppConfig();

    const progressPercentage = progress.total > 0 ? (progress.current / progress.total) * 100 : 0;

    // Metrics for REVIEW state
    const reviewMetrics = useMemo(() => {
        if (!processedBookmarks || processedBookmarks.length === 0) {
            return {
                total: 0,
                proposedFolders: 0,
                smartRuleMatches: 0,
                lowConfidence: 0
            };
        }

        const foldersSet = new Set<string>();
        let lowConf = 0;
        let ruleMatches = 0;

        processedBookmarks.forEach(pb => {
            if (pb.path && pb.path.length > 0) {
                foldersSet.add(pb.path.join(' > '));
            }
            if ((pb.confidence ?? 100) < 70) {
                lowConf++;
            }
            if (pb.confidence === 100) {
                ruleMatches++;
            }
        });

        return {
            total: processedBookmarks.length,
            proposedFolders: foldersSet.size,
            smartRuleMatches: ruleMatches,
            lowConfidence: lowConf
        };
    }, [processedBookmarks]);

    const LogViewerButton = () => (
        <div className="mt-3">
            <button
                onClick={onOpenLogModal}
                className="w-full text-xs text-sky-400 border border-sky-400/30 rounded-lg py-1.5 hover:bg-sky-400/10 transition-colors"
            >
                View Execution Logs
            </button>
        </div>
    );

    const TokenUsageDisplay = () => sessionTokenUsage.totalTokens > 0 ? (
        <div className="text-[11px] text-center text-gray-400 mb-3 p-2 bg-gray-900/60 rounded-lg border border-white/5">
            <span>Tokens: </span>
            <span className="font-mono text-emerald-400 font-bold">{formatNumber(sessionTokenUsage.totalTokens)}</span>
            <span className="text-gray-500"> (In: </span>
            <span className="font-mono text-sky-400">{formatNumber(sessionTokenUsage.promptTokens)}</span>
            <span className="text-gray-500">, Out: </span>
            <span className="font-mono text-yellow-400">{formatNumber(sessionTokenUsage.completionTokens)}</span>
            <span className="text-gray-500">)</span>
        </div>
    ) : null;

    const renderContent = () => {
        switch (appState) {
            case AppState.LOADED:
                return (
                    <div className="flex flex-col h-full justify-center items-center text-center px-2">
                        <div className="w-16 h-16 bg-sky-500/20 rounded-2xl flex items-center justify-center mb-5">
                            <span className="text-3xl text-sky-400">⚡</span>
                        </div>
                        <h3 className="text-lg font-bold text-white mb-1.5">Ready to Organize</h3>
                        <p className="text-xs text-gray-400 mb-5 leading-relaxed">
                            {formatNumber(bookmarks.length)} bookmarks ready. Select an AI Profile and start organizing your library into a clean taxonomy.
                        </p>

                        <div className="w-full mb-5 text-left">
                            <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">AI Profile</label>
                            <select
                                value={activeProfileId || ''}
                                onChange={(e) => setActiveProfileId(e.target.value || null)}
                                className="w-full bg-[#161a22] border border-white/10 rounded-lg p-2 text-xs text-gray-200 outline-none focus:ring-1 focus:ring-sky-500"
                            >
                                <option value="" disabled>-- Select Profile --</option>
                                {aiProfiles.map(p => (
                                    <option key={p.id} value={p.id}>{p.name} {p.isDefault ? '(Default)' : ''}</option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-2.5 w-full">
                            <button
                                onClick={onStart}
                                className="w-full bg-emerald-600 text-white font-semibold py-2.5 px-4 rounded-lg hover:bg-emerald-500 transition-all shadow-md active:scale-98 text-xs"
                            >
                                Start Full Restructuring
                            </button>

                            <button
                                onClick={onRestructureMissing}
                                className="w-full bg-amber-500/10 text-amber-400 border border-amber-500/30 font-semibold py-2 px-4 rounded-lg hover:bg-amber-500/20 transition-all flex items-center justify-center gap-1.5 text-xs"
                            >
                                <span>⟳</span> Organize Root Bookmarks Only
                            </button>

                            <div className="pt-3 border-t border-white/5 w-full text-left">
                                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">AI Architecture Planner</span>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        onClick={() => onSuggestStructure?.('domains')}
                                        disabled={isGeneratingStructure}
                                        className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-200 text-xs py-2 px-2 rounded-lg border border-white/5 transition-colors text-center"
                                        title="Analyze URL domains to suggest a clean folder hierarchy"
                                    >
                                        Plan from URLs
                                    </button>
                                    <button
                                        onClick={() => onSuggestStructure?.('tags')}
                                        disabled={isGeneratingStructure}
                                        className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-200 text-xs py-2 px-2 rounded-lg border border-white/5 transition-colors text-center"
                                        title="Analyze tags to suggest a folder taxonomy"
                                    >
                                        Plan from Tags
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case AppState.STRUCTURED:
                return (
                    <div className="flex flex-col h-full justify-center items-center text-center px-2">
                        <div className="w-16 h-16 bg-emerald-500/20 rounded-2xl flex items-center justify-center mb-5">
                            <span className="text-3xl text-emerald-400">✓</span>
                        </div>
                        <h3 className="text-lg font-bold text-white mb-1.5">Structured Library</h3>
                        <p className="text-xs text-gray-400 mb-6 leading-relaxed">
                            Your bookmarks are organized into an active taxonomy. You can re-run AI restructuring or plan a new structure anytime.
                        </p>
                        <div className="space-y-2.5 w-full">
                            <button
                                onClick={onStart}
                                className="w-full bg-sky-600 text-white font-semibold py-2.5 px-4 rounded-lg hover:bg-sky-500 transition-all shadow-md text-xs"
                            >
                                Re-run AI Restructuring
                            </button>

                            <button
                                onClick={onRestructureMissing}
                                className="w-full bg-amber-500/10 text-amber-400 border border-amber-500/30 font-semibold py-2 px-4 rounded-lg hover:bg-amber-500/20 transition-all flex items-center justify-center gap-1.5 text-xs"
                            >
                                <span>⟳</span> Organize Root Bookmarks
                            </button>

                            <div className="pt-3 border-t border-white/5 w-full text-left">
                                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-2">AI Architecture Planner</span>
                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        onClick={() => onSuggestStructure?.('domains')}
                                        disabled={isGeneratingStructure}
                                        className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-200 text-xs py-2 px-2 rounded-lg border border-white/5 transition-colors text-center"
                                    >
                                        Plan from URLs
                                    </button>
                                    <button
                                        onClick={() => onSuggestStructure?.('tags')}
                                        disabled={isGeneratingStructure}
                                        className="bg-gray-800 hover:bg-gray-700 disabled:opacity-50 text-gray-200 text-xs py-2 px-2 rounded-lg border border-white/5 transition-colors text-center"
                                    >
                                        Plan from Tags
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case AppState.PLANNING: {
                const handleAddSessionRule = (folderName: string, path: string[]) => {
                    const pattern = prompt(`Assign smart rule for "${folderName}":\nEnter tag name or link keyword (e.g. github.com, tutorial)`);
                    if (pattern) {
                        const type = pattern.includes('.') ? 'link' : 'tag';
                        const newRule: SmartClassifyRule = {
                            id: `session-${Date.now()}-${Math.random()}`,
                            name: `Auto to ${folderName}`,
                            type,
                            pattern,
                            targetPath: path,
                            enabled: true,
                            createdAt: Date.now()
                        };
                        onSessionRulesChange([...sessionRules, newRule]);
                    }
                };

                const renderTree = (nodes: any[], currentPath: string[] = []) => (
                    <ul className="pl-3 border-l border-gray-700/60 space-y-1.5 mt-1">
                        {nodes.map((node: any) => {
                            const nodePath = [...currentPath, node.name];
                            const nodeRules = sessionRules.filter(r => r.targetPath.join('/') === nodePath.join('/'));

                            return (
                                <li key={node.id} className="text-xs group">
                                    <div className="flex items-center justify-between">
                                        <div className="flex-1 truncate">
                                            <span className="text-sky-400 mr-1.5">📁</span> {node.name}
                                        </div>
                                        <button
                                            onClick={() => handleAddSessionRule(node.name, nodePath)}
                                            className="ml-2 text-[10px] bg-emerald-500/20 text-emerald-400 px-1.5 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity hover:bg-emerald-500/40"
                                            title="Assign automatic classification rule to this folder"
                                        >
                                            + Rule
                                        </button>
                                    </div>
                                    {nodeRules.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-1 pl-4">
                                            {nodeRules.map(r => (
                                                <span key={r.id} className="text-[9px] bg-gray-800 text-gray-300 px-1.5 py-0.5 rounded border border-gray-700 flex items-center space-x-1">
                                                    <span>{r.type === 'tag' ? '🏷️' : '🔗'} {r.pattern}</span>
                                                    <button
                                                        onClick={() => onSessionRulesChange(sessionRules.filter(item => item.id !== r.id))}
                                                        className="text-gray-500 hover:text-red-400 font-bold ml-1 text-[10px]"
                                                        title="Remove rule"
                                                    >
                                                        ×
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                    {node.children && node.children.length > 0 && renderTree(node.children, nodePath)}
                                </li>
                            );
                        })}
                    </ul>
                );

                return (
                    <>
                        <h3 className="text-base font-bold text-white mb-1.5">Taxonomy Planning</h3>
                        <p className="text-xs text-gray-400 mb-3">AI proposed the following folder architecture. Confirm to execute detailed classification.</p>

                        <div className="bg-gray-900/60 rounded-xl p-3 flex-1 overflow-y-auto mb-4 border border-white/5 shadow-inner custom-scrollbar">
                            {isGeneratingStructure ? (
                                <div className="flex flex-col items-center justify-center h-full space-y-2.5">
                                    <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-emerald-500"></div>
                                    <span className="text-xs text-emerald-400 font-medium">Generating folder architecture...</span>
                                </div>
                            ) : proposedStructure.length > 0 ? (
                                <div className="text-gray-300">
                                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider block mb-1">Proposed Architecture:</span>
                                    {renderTree(proposedStructure)}
                                </div>
                            ) : (
                                <div className="text-center text-gray-500 text-xs py-8">Waiting for AI proposal...</div>
                            )}
                        </div>

                        <div className="space-y-2 mt-auto">
                            <button
                                onClick={onConfirmProposedStructure}
                                disabled={proposedStructure.length === 0}
                                className="w-full bg-emerald-600 text-white font-semibold py-2.5 px-4 rounded-lg hover:bg-emerald-500 transition-all shadow-md text-xs disabled:opacity-50"
                            >
                                Confirm Proposed Structure
                            </button>
                            <button
                                onClick={onDiscard}
                                className="w-full bg-gray-700 hover:bg-gray-600 text-gray-200 font-medium py-2 px-4 rounded-lg transition-colors text-xs"
                            >
                                Cancel & Retry
                            </button>
                        </div>
                    </>
                );
            }

            case AppState.PROCESSING:
                return (
                    <>
                        <h3 className="text-base font-bold text-white mb-1">
                            Processing Bookmarks...
                        </h3>
                        <p className="text-xs text-gray-400 mb-3">
                            Processed {formatNumber(progress.current)} of {formatNumber(progress.total)} bookmarks.
                        </p>
                        <div className="w-full bg-gray-800 rounded-full h-2 mb-4 overflow-hidden">
                            <div
                                className="bg-emerald-500 h-2 rounded-full transition-all duration-300 ease-out"
                                style={{ width: `${progressPercentage}%` }}
                            />
                        </div>
                        <div className="bg-gray-900/60 rounded-xl p-3 flex-1 overflow-y-auto custom-scrollbar border border-white/5">
                            <h4 className="text-xs font-semibold text-gray-300 mb-2">Execution Logs</h4>
                            <div className="space-y-1.5">
                                {logs.slice(-10).map((log, index) => {
                                    const isError = log.toLowerCase().includes('lỗi') || log.toLowerCase().includes('error') || log.toLowerCase().includes('failed');
                                    const isSuccess = log.toLowerCase().includes('hoàn tất') || log.toLowerCase().includes('success') || log.toLowerCase().includes('complete');
                                    const isProcessing = log.toLowerCase().includes('đang') || log.toLowerCase().includes('processing') || log.toLowerCase().includes('batch');

                                    return (
                                        <div
                                            key={index}
                                            className={`flex items-start p-1.5 rounded text-[11px] ${
                                                isError ? 'bg-red-900/20 text-red-300 border-l-2 border-red-500' :
                                                isSuccess ? 'bg-emerald-900/20 text-emerald-300 border-l-2 border-emerald-500' :
                                                isProcessing ? 'bg-sky-900/20 text-sky-300 border-l-2 border-sky-500' :
                                                'bg-gray-800/40 text-gray-300'
                                            }`}
                                        >
                                            <span className="mr-1.5 flex-shrink-0 font-bold">
                                                {isError ? '✕' : isSuccess ? '✓' : isProcessing ? '⟳' : '•'}
                                            </span>
                                            <span className="flex-1 truncate">{log}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                        <div className="space-y-2 mt-3">
                            <button
                                onClick={onStop}
                                className="w-full bg-amber-600 text-white font-medium py-2 px-3 rounded-lg hover:bg-amber-500 transition-colors text-xs"
                            >
                                Stop Gracefully
                            </button>
                            {onForceStop && (
                                <button
                                    onClick={onForceStop}
                                    className="w-full bg-red-600/80 text-white font-medium py-1.5 px-3 rounded-lg hover:bg-red-600 transition-colors text-xs"
                                >
                                    Force Terminate
                                </button>
                            )}
                        </div>
                        <LogViewerButton />
                    </>
                );

            case AppState.REVIEW:
                return (
                    <>
                        <h3 className="text-base font-bold text-white mb-1">Review AI Restructure</h3>
                        <p className="text-xs text-gray-400 mb-3">AI finished reorganizing your bookmarks. Review the proposed paths before applying.</p>

                        <TokenUsageDisplay />

                        {/* AI Restructure Summary */}
                        <div className="grid grid-cols-2 gap-2 mb-3">
                            <div className="p-2.5 bg-gray-900/80 rounded-lg border border-white/5">
                                <span className="block text-[10px] font-bold text-gray-500 uppercase">Categorized</span>
                                <span className="text-base font-bold text-white">{formatNumber(reviewMetrics.total)}</span>
                            </div>
                            <div className="p-2.5 bg-gray-900/80 rounded-lg border border-white/5">
                                <span className="block text-[10px] font-bold text-gray-500 uppercase">New Folders</span>
                                <span className="text-base font-bold text-sky-400">{reviewMetrics.proposedFolders}</span>
                            </div>
                            <div className="p-2.5 bg-gray-900/80 rounded-lg border border-white/5">
                                <span className="block text-[10px] font-bold text-gray-500 uppercase">Smart Rules</span>
                                <span className="text-base font-bold text-emerald-400">{reviewMetrics.smartRuleMatches}</span>
                            </div>
                            <div className="p-2.5 bg-gray-900/80 rounded-lg border border-white/5">
                                <span className="block text-[10px] font-bold text-gray-500 uppercase">Low Match (&lt;70%)</span>
                                <span className={`text-base font-bold ${reviewMetrics.lowConfidence > 0 ? 'text-amber-400' : 'text-gray-400'}`}>
                                    {reviewMetrics.lowConfidence}
                                </span>
                            </div>
                        </div>

                        <div className="bg-gray-900/60 rounded-xl p-3 flex-1 overflow-y-auto mb-3 custom-scrollbar border border-white/5">
                            <h4 className="text-xs font-semibold text-gray-300 mb-2">Restructure History</h4>
                            <div className="space-y-1.5">
                                {logs.slice(-8).map((log, index) => (
                                    <div key={index} className="text-[11px] text-gray-400 truncate p-1 bg-gray-800/40 rounded">
                                        • {log}
                                    </div>
                                ))}
                            </div>
                        </div>

                        <LogViewerButton />

                        <div className="space-y-2 mt-3">
                            <button
                                onClick={onApply}
                                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-semibold py-2.5 px-4 rounded-lg transition-all shadow-md text-xs active:scale-98"
                            >
                                Apply All Changes
                            </button>
                            <button
                                onClick={onDiscard}
                                className="w-full bg-gray-700 hover:bg-gray-600 text-gray-300 font-medium py-2 px-4 rounded-lg transition-colors text-xs"
                            >
                                Discard & Revert
                            </button>
                        </div>
                    </>
                );

            case AppState.ERROR:
                return (
                    <>
                        <h3 className="text-base font-bold text-white mb-1.5">Processing Interrupted</h3>
                        <TokenUsageDisplay />
                        <div className="bg-red-900/30 border border-red-700/50 text-red-300 p-3 rounded-lg text-xs mb-3">
                            <div className="flex items-start">
                                <WarningIcon className="w-5 h-5 mr-2 flex-shrink-0 text-red-400" />
                                <div>
                                    <strong className="font-bold">Error Notice: </strong>
                                    <span>{errorDetails || 'An unexpected error occurred during processing.'}</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-gray-900/60 rounded-xl p-3 flex-1 overflow-y-auto mb-3 custom-scrollbar border border-white/5">
                            <ul className="text-[11px] text-gray-400 space-y-1 font-mono">
                                {logs.map((log, index) => (
                                    <li key={index} className={log.toLowerCase().includes('error') || log.toLowerCase().includes('lỗi') ? 'text-red-400' : ''}>
                                        {log}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <LogViewerButton />
                        <div className="space-y-2 mt-3">
                            {hasPartialResults && (
                                <button
                                    onClick={onContinue}
                                    className="w-full bg-sky-600 hover:bg-sky-500 text-white font-semibold py-2 px-3 rounded-lg transition-colors text-xs"
                                >
                                    Resume Processing
                                </button>
                            )}
                            {hasPartialResults && (
                                <button
                                    onClick={onApply}
                                    className="w-full bg-emerald-600/80 hover:bg-emerald-600 text-white font-semibold py-2 px-3 rounded-lg transition-colors text-xs"
                                >
                                    Apply Partial Results
                                </button>
                            )}
                            <button
                                onClick={onDiscard}
                                className="w-full bg-gray-700 hover:bg-gray-600 text-gray-300 font-medium py-2 px-3 rounded-lg transition-colors text-xs"
                            >
                                Reset & Discard
                            </button>
                        </div>
                    </>
                );
        }
    };

    return (
        <aside className="w-80 bg-[#1b1f27] p-4 flex-shrink-0 flex flex-col border-l border-white/5">
            <div className="flex-1 flex flex-col min-h-0">
                {renderContent()}
            </div>
        </aside>
    );
});

export default RestructurePanel;
