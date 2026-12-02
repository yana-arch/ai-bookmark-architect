import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/src/services/supabaseClient';
import type { User, Session } from '@supabase/supabase-js';

export const useAuth = () => {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (!isSupabaseConfigured) {
            setIsLoading(false);
            setUser(null);
            setSession(null);
            return;
        }

        // Check active sessions and sets the user
        const initializeAuth = async () => {
            try {
                const { data: { session } } = await supabase.auth.getSession();
                setSession(session);
                setUser(session?.user ?? null);
            } catch (err) {
                console.error('Failed to get Supabase session:', err);
            } finally {
                setIsLoading(false);
            }
        };

        initializeAuth();

        // Listen for changes on auth state (logged in, signed out, etc.)
        const { data: { subscription } } = supabase.auth.onAuthStateChange(
            async (_event, session) => {
                setSession(session);
                setUser(session?.user ?? null);
                setIsLoading(false);
            }
        );

        return () => {
            subscription.unsubscribe();
        };
    }, []);

    const signOut = useCallback(async () => {
        if (!isSupabaseConfigured) return;
        setIsLoading(true);
        try {
            await supabase.auth.signOut();
        } finally {
            setIsLoading(false);
        }
    }, []);

    return {
        user,
        session,
        isLoading,
        isAuthenticated: isSupabaseConfigured && !!session,
        isConfigured: isSupabaseConfigured,
        signOut
    };
};
