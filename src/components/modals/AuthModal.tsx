import React, { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '@/src/services/supabaseClient';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: () => void;
  onAuthError: (error: string) => void;
}

const AuthModal: React.FC<AuthModalProps> = ({
    isOpen,
    onClose,
    onAuthSuccess,
    onAuthError
}) => {
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!isOpen || !isSupabaseConfigured) return;

        // Listen for auth state changes
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (event, session) => {
                if (event === 'SIGNED_IN' && session) {
                    setIsLoading(false);
                    setError(null);
                    onAuthSuccess();
                    onClose();
                } else if (event === 'SIGNED_OUT') {
                    setIsLoading(false);
                }
            }
        );

        return () => subscription.unsubscribe();
    }, [isOpen, onAuthSuccess, onClose]);

    const handleGoogleSignIn = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'google',
                options: {
                    redirectTo: window.location.origin
                }
            });

            if (error) {
                throw error;
            }
        } catch (err: any) {
            setError(err.message || 'Failed to sign in with Google');
            setIsLoading(false);
        }
    };

    const handleGitHubSignIn = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const { error } = await supabase.auth.signInWithOAuth({
                provider: 'github',
                options: {
                    redirectTo: window.location.origin
                }
            });

            if (error) {
                throw error;
            }
        } catch (err: any) {
            setError(err.message || 'Failed to sign in with GitHub');
            setIsLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[#282C34] rounded-xl shadow-2xl p-6 w-full max-w-md mx-4">
                <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-bold text-white">Sign In</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-white text-2xl"
                    >
                        ×
                    </button>
                </div>

                {!isSupabaseConfigured ? (
                    <div className="space-y-4">
                        <div className="p-4 bg-amber-900/20 border border-amber-600/40 rounded-lg">
                            <h3 className="text-sm font-semibold text-amber-400 mb-1">Cloud Sync Not Configured</h3>
                            <p className="text-xs text-gray-300">
                                Cloud authentication requires Supabase environment variables (<code className="text-amber-300">VITE_SUPABASE_URL</code> and <code className="text-amber-300">VITE_SUPABASE_ANON_KEY</code>). All local bookmark features, IndexedDB storage, and AI restructuring work completely without cloud configuration.
                            </p>
                        </div>
                        <button
                            onClick={onClose}
                            className="w-full bg-gray-800 hover:bg-gray-700 text-white px-4 py-2 rounded-md text-sm transition-colors"
                        >
                            Close
                        </button>
                    </div>
                ) : isLoading ? (
                    <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-400"></div>
                        <span className="ml-3 text-gray-300">Processing...</span>
                    </div>
                ) : (
                    <div className="space-y-4">
                        <p className="text-gray-300 text-sm">
                            Sign in to sync and back up your bookmark architecture to the cloud.
                        </p>

                        {error && (
                            <div className="p-3 bg-red-900/20 border border-red-700 rounded-md">
                                <p className="text-red-400 text-sm">{error}</p>
                            </div>
                        )}

                        <div className="space-y-3">
                            <button
                                onClick={handleGoogleSignIn}
                                disabled={isLoading}
                                className="w-full flex items-center justify-center space-x-3 bg-white hover:bg-gray-100 disabled:bg-gray-300 disabled:cursor-not-allowed text-gray-900 px-4 py-3 rounded-md transition-colors"
                            >
                                <svg className="w-5 h-5" viewBox="0 0 24 24">
                                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                                </svg>
                                <span>Sign In with Google</span>
                            </button>

                            <button
                                onClick={handleGitHubSignIn}
                                disabled={isLoading}
                                className="w-full flex items-center justify-center space-x-3 bg-gray-800 hover:bg-gray-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white px-4 py-3 rounded-md transition-colors"
                            >
                                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                                    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
                                </svg>
                                <span>Sign In with GitHub</span>
                            </button>
                        </div>
                    </div>
                )}

                <div className="mt-6 pt-4 border-t border-gray-700">
                    <p className="text-xs text-gray-500 text-center">
                        Your library is encrypted and safely persisted.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default AuthModal;
