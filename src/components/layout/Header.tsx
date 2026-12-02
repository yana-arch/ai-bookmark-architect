import React, { useState, useRef, useEffect } from 'react';
import { AILogoIcon, UploadIcon, ImportIcon, ChartIcon, UserIcon, LogOutIcon, ChevronDownIcon, CogIcon } from '@/src/components/ui/Icons';
import { useAuth } from '@/src/hooks/useAuth';

interface HeaderProps {
    onOpenBackup: () => void;
    onOpenData: () => void;
    onOpenAnalytics: () => void;
    onOpenSettings: () => void;
    onOpenAuth: () => void;
    isSidebarOpen?: boolean;
    onToggleSidebar?: () => void;
    isRestructureOpen?: boolean;
    onToggleRestructure?: () => void;
}

const Header: React.FC<HeaderProps> = ({
    onOpenBackup, onOpenData, onOpenAnalytics, onOpenSettings, onOpenAuth,
    isSidebarOpen = true, onToggleSidebar,
    isRestructureOpen = true, onToggleRestructure
}) => {
    const { user, isAuthenticated, signOut } = useAuth();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsMenuOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const userInitial = user?.email?.[0].toUpperCase() || 'U';
    const userAvatar = user?.user_metadata?.avatar_url;

    return (
        <header className="flex items-center justify-between px-4 py-3 border-b border-white/5 flex-shrink-0 bg-[#1e222b] backdrop-blur-md">
            <div className="flex items-center space-x-3">
                {onToggleSidebar && (
                    <button
                        onClick={onToggleSidebar}
                        className={`p-1.5 rounded-lg transition-colors ${
                            isSidebarOpen ? 'text-emerald-400 bg-white/5' : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`}
                        title={isSidebarOpen ? 'Collapse Sidebar' : 'Expand Sidebar'}
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h10M4 18h16" />
                        </svg>
                    </button>
                )}

                <h1 className="text-base font-bold text-white flex items-center">
                    <AILogoIcon className="w-5 h-5 mr-2.5 text-emerald-400" />
                    <span className="hidden sm:inline tracking-tight">AI Bookmark Architect</span>
                    <span className="sm:hidden font-semibold">Architect</span>
                </h1>
            </div>

            <div className="flex items-center space-x-2">
                <div className="flex items-center space-x-1 mr-1 border-r border-white/10 pr-2">
                    <button
                        onClick={onOpenBackup}
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                        title="Cloud Sync"
                    >
                        <UploadIcon className="w-4 h-4" />
                    </button>
                    <button
                        onClick={onOpenData}
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                        title="Import & Export"
                    >
                        <ImportIcon className="w-4 h-4" />
                    </button>
                    <button
                        onClick={onOpenAnalytics}
                        className="p-1.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-all"
                        title="Analytics Dashboard"
                    >
                        <ChartIcon className="w-4 h-4" />
                    </button>
                </div>

                {/* Always visible Settings Cog */}
                <button
                    onClick={onOpenSettings}
                    className="p-1.5 text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition-colors"
                    title="Settings"
                >
                    <CogIcon className="w-4 h-4" />
                </button>

                {/* Panel toggle for RestructurePanel */}
                {onToggleRestructure && (
                    <button
                        onClick={onToggleRestructure}
                        className={`p-1.5 rounded-lg transition-colors ${
                            isRestructureOpen ? 'text-sky-400 bg-white/5' : 'text-gray-400 hover:text-white hover:bg-white/5'
                        }`}
                        title={isRestructureOpen ? 'Collapse AI Panel' : 'Expand AI Panel'}
                    >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                        </svg>
                    </button>
                )}

                {/* Authentication Menu */}
                {isAuthenticated ? (
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={() => setIsMenuOpen(!isMenuOpen)}
                            className="flex items-center space-x-1.5 p-1 pl-2 pr-1 rounded-full bg-white/5 border border-white/10 hover:bg-white/10 transition-all ml-1"
                        >
                            <div className="w-6 h-6 rounded-full overflow-hidden bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center">
                                {userAvatar ? (
                                    <img src={userAvatar} alt="User" className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-[10px] font-bold text-emerald-400">{userInitial}</span>
                                )}
                            </div>
                            <ChevronDownIcon className={`w-3.5 h-3.5 text-gray-400 transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`} />
                        </button>

                        {isMenuOpen && (
                            <div className="absolute right-0 mt-2 w-52 bg-[#1b1f27] border border-white/10 rounded-xl shadow-2xl py-1.5 z-50 animate-slideDown">
                                <div className="px-3 py-2 border-b border-white/5 mb-1">
                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Signed in as</p>
                                    <p className="text-xs text-white truncate font-medium">{user?.email}</p>
                                </div>
                                <button
                                    onClick={() => { onOpenSettings(); setIsMenuOpen(false); }}
                                    className="w-full flex items-center px-3 py-2 text-xs text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                                >
                                    <CogIcon className="w-4 h-4 mr-2.5 text-gray-400" />
                                    System Settings
                                </button>
                                <button
                                    onClick={() => { onOpenBackup(); setIsMenuOpen(false); }}
                                    className="w-full flex items-center px-3 py-2 text-xs text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                                >
                                    <UploadIcon className="w-4 h-4 mr-2.5 text-gray-400" />
                                    Cloud Sync Status
                                </button>
                                <div className="h-px bg-white/5 my-1" />
                                <button
                                    onClick={() => { signOut(); setIsMenuOpen(false); }}
                                    className="w-full flex items-center px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 transition-colors"
                                >
                                    <LogOutIcon className="w-4 h-4 mr-2.5" />
                                    Sign Out
                                </button>
                            </div>
                        )}
                    </div>
                ) : (
                    <button
                        onClick={onOpenAuth}
                        className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-all shadow-md ml-1"
                    >
                        <UserIcon className="w-3.5 h-3.5" />
                        <span>Sign In</span>
                    </button>
                )}
            </div>
        </header>
    );
};

export default Header;
