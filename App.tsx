import React, { useState } from 'react';
import { AppState, type Bookmark } from '@/types';
import Sidebar from '@/src/components/layout/Sidebar';
import Header from '@/src/components/layout/Header';
import BookmarkList from '@/src/components/features/BookmarkList';
import RestructurePanel from '@/src/components/features/RestructurePanel';
import NotificationToast from '@/src/components/ui/NotificationToast';
import FileDropzone from '@/src/components/ui/FileDropzone';
import { ErrorBoundary } from '@/src/components/features/ErrorBoundary';
import AppModals from '@/src/components/layout/AppModals';
import { useAppLogic } from '@/src/hooks/useAppLogic';
import { useAuth } from '@/src/hooks/useAuth';
import { systemRepo } from '@/src/db/repositories/system';
import { libraryRepo } from '@/src/db/repositories/library';

const App: React.FC = () => {
    const {
        context,
        ui,
        processing,
        planning,
        duplicates,
        brokenLinks,
        importExport,
        search,
        orchestration
    } = useAppLogic();

    const { isLoading: isAuthLoading } = useAuth();
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [isRestructureOpen, setIsRestructureOpen] = useState(true);

    if (context.isLoading || isAuthLoading) {
        return (
            <div className="flex h-screen w-full bg-[#1E2127] items-center justify-center">
                <div className="flex flex-col items-center space-y-4">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-400"></div>
                    <p className="text-gray-400 text-lg font-medium animate-pulse">Initializing Architecture...</p>
                </div>
            </div>
        );
    }

    return (
        <ErrorBoundary>
            <div className="flex h-screen w-full bg-[#1E2127] text-gray-300 font-sans">
                <AppModals 
                    isGlobalSettingsModalOpen={ui.isGlobalSettingsModalOpen}
                    setIsGlobalSettingsModalOpen={ui.setIsGlobalSettingsModalOpen}
                    isAuthModalOpen={ui.isAuthModalOpen}
                    setIsAuthModalOpen={ui.setIsAuthModalOpen}
                    settingsTab={ui.settingsTab}
                    processImport={importExport.processImport}
                    handleExportBookmarks={importExport.handleExportBookmarks}
                    importFile={importExport.importFile}
                    previewBookmarks={importExport.previewBookmarks}
                    handleFileSelect={importExport.handleFileSelect}
                    duplicateStats={duplicates.duplicateStats}
                    handleCleanDuplicates={duplicates.handleCleanDuplicates}
                    brokenLinks={brokenLinks.brokenLinks}
                    brokenLinkCheckState={brokenLinks.brokenLinkCheckState}
                    brokenLinkCheckProgress={brokenLinks.brokenLinkCheckProgress}
                    handleStartBrokenLinkCheck={brokenLinks.handleStartBrokenLinkCheck}
                    handleCancelBrokenLinkCheck={brokenLinks.handleCancelBrokenLinkCheck}
                    handleCleanBrokenLinks={brokenLinks.handleCleanBrokenLinks}
                    handleUploadData={importExport.handleUploadData}
                    handleImportData={importExport.handleImportData}
                    handleDeleteBackup={importExport.handleDeleteBackup}
                    isLogModalOpen={ui.isLogModalOpen}
                    setIsLogModalOpen={ui.setIsLogModalOpen}
                    detailedLogs={processing.detailedLogs}
                    onClearLogs={() => {
                        systemRepo.clearLogs();
                        processing.setDetailedLogs([]);
                    }}
                    isAnalyticsDashboardOpen={ui.isAnalyticsDashboardOpen}
                    setIsAnalyticsDashboardOpen={ui.setIsAnalyticsDashboardOpen}
                    planningPrompt={planning.planningPrompt}
                    onPlanningPromptChange={planning.setPlanningPrompt}
                />
            
                <div className="fixed bottom-4 right-4 z-50 space-y-2">
                    {context.notifications.map((notification, index) => (
                        <NotificationToast
                            key={notification.id}
                            id={notification.id}
                            message={notification.message}
                            type={notification.type}
                            duration={notification.duration}
                            action={notification.action}
                            index={index}
                            onDismiss={ui.handleDismissNotification}
                        />
                    ))}
                </div>
            
                <div className="w-full max-w-10xl mx-auto flex h-full p-4">
                    <main className="flex flex-1 bg-[#282C34] rounded-xl shadow-2xl overflow-hidden">
                        {isSidebarOpen && (
                            <Sidebar
                                selectedFolderId={ui.selectedFolderId}
                                onSelectFolder={ui.setSelectedFolderId}
                                onImport={() => ui.openSettings('data')}
                                onExport={() => ui.openSettings('data')}
                                duplicateCount={duplicates.duplicateStats.count}
                                onOpenDuplicateModal={() => ui.openSettings('health')}
                                onStartBrokenLinkCheck={brokenLinks.handleStartBrokenLinkCheck}
                                brokenLinkCheckState={brokenLinks.brokenLinkCheckState}
                                brokenLinkCheckProgress={brokenLinks.brokenLinkCheckProgress}
                                searchQuery={search.searchQuery}
                                onSearchChange={search.setSearchQuery}
                            />
                        )}

                        <div className="flex-1 flex flex-col min-w-0">
                            <Header 
                                onOpenBackup={() => ui.openSettings('backup')}
                                onOpenData={() => ui.openSettings('data')}
                                onOpenAnalytics={() => ui.setIsAnalyticsDashboardOpen(true)}
                                onOpenSettings={() => ui.setIsGlobalSettingsModalOpen(true)}
                                onOpenAuth={() => ui.setIsAuthModalOpen(true)}
                                isSidebarOpen={isSidebarOpen}
                                onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
                                isRestructureOpen={isRestructureOpen}
                                onToggleRestructure={() => setIsRestructureOpen(prev => !prev)}
                            />
                       
                            {context.appState === AppState.EMPTY && (
                                <FileDropzone 
                                    onFileLoaded={(fileName, loaded) => {
                                        importExport.handleFileLoaded(fileName, loaded);
                                        ui.openSettings('data');
                                    }}
                                    onLoadSample={async () => {
                                        const sampleBookmarks: Bookmark[] = [
                                            { id: `sb-${Date.now()}-1`, title: 'React Documentation', url: 'https://react.dev', tags: ['react', 'frontend', 'javascript'], parentId: null, path: [] },
                                            { id: `sb-${Date.now()}-2`, title: 'Tailwind CSS Framework', url: 'https://tailwindcss.com', tags: ['css', 'styling', 'frontend'], parentId: null, path: [] },
                                            { id: `sb-${Date.now()}-3`, title: 'TypeScript Official Handbook', url: 'https://www.typescriptlang.org/docs/', tags: ['typescript', 'javascript', 'lang'], parentId: null, path: [] },
                                            { id: `sb-${Date.now()}-4`, title: 'Hacker News Community', url: 'https://news.ycombinator.com', tags: ['news', 'tech', 'community'], parentId: null, path: [] },
                                            { id: `sb-${Date.now()}-5`, title: 'GitHub Code Repository', url: 'https://github.com', tags: ['dev', 'git', 'tools'], parentId: null, path: [] },
                                            { id: `sb-${Date.now()}-6`, title: 'Google Gemini AI Studio', url: 'https://ai.google.dev', tags: ['ai', 'gemini', 'llm'], parentId: null, path: [] }
                                        ];
                                        context.setBookmarks(sampleBookmarks);
                                        await libraryRepo.syncBookmarks(sampleBookmarks);
                                        context.setAppState(AppState.LOADED);
                                    }}
                                />
                            )}

                            {(context.appState !== AppState.EMPTY) && (
                                <div className="flex flex-1 min-h-0">
                                    <BookmarkList
                                        bookmarks={ui.bookmarksToDisplay}
                                        folderName={ui.listTitle}
                                        noBookmarksMessage={ui.bookmarksToDisplay.length === 0 ? 'No bookmarks found.' : ''}
                                        processedBookmarks={processing.processedBookmarks}
                                        onRevertProposedBookmark={(url) => {
                                            const original = context.bookmarks.find(b => b.url === url);
                                            if (original) {
                                                processing.setProcessedBookmarks(prev =>
                                                    prev.map(pb => pb.url === url ? { ...pb, path: original.path || [] } : pb)
                                                );
                                            }
                                        }}
                                        onUpdateProposedBookmark={(url, newPath) => {
                                            processing.setProcessedBookmarks(prev =>
                                                prev.map(pb => pb.url === url ? { ...pb, path: newPath } : pb)
                                            );
                                        }}
                                    />
                                    {isRestructureOpen && (
                                        <RestructurePanel
                                            onStart={() => orchestration.startRestructuring(false)}
                                            onStop={processing.stopProcessing}
                                            onForceStop={processing.forceStop}
                                            onApply={orchestration.applyChanges}
                                            onDiscard={orchestration.discardChanges}
                                            onContinue={orchestration.continueRestructuring}
                                            onOpenLogModal={() => ui.setIsLogModalOpen(true)}
                                            onSuggestStructure={planning.generateStructureSuggestion}
                                            onConfirmProposedStructure={planning.confirmProposedStructure}
                                            proposedStructure={planning.proposedStructure}
                                            isGeneratingStructure={planning.isPlanning}
                                            onOpenAIConfigModal={() => ui.openSettings('providers')}
                                            onRestructureMissing={orchestration.restructureMissingBookmarks}
                                            sessionRules={context.sessionRules}
                                            onSessionRulesChange={context.setSessionRules}
                                            progress={{
                                                current: processing.processedBookmarks.length > 0 ? processing.processedBookmarks.length : processing.progress.current,
                                                total: context.bookmarks.length > 0 ? context.bookmarks.length : processing.progress.total,
                                            }}
                                            logs={processing.logs}
                                            errorDetails={processing.errorDetails}
                                            sessionTokenUsage={processing.sessionTokenUsage}
                                            hasPartialResults={processing.processedBookmarks.length > 0}
                                            processedBookmarks={processing.processedBookmarks}
                                        />
                                    )}
                                </div>
                            )}
                        </div>
                    </main>
                </div>
            </div>
        </ErrorBoundary>
    );
};

export default App;
