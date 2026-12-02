import React, { useState, useCallback } from 'react';
import type { AIProfile, Notification } from '@/types';
import { settingsRepo } from '@/src/db/repositories/settings';

export const useAIProfiles = (
    aiProfiles: AIProfile[],
    setAiProfiles: React.Dispatch<React.SetStateAction<AIProfile[]>>,
    setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>
) => {
    const [activeProfileId, setActiveProfileId] = useState<string | null>(null);

    const handleSaveProfile = useCallback(async (profile: AIProfile) => {
        try {
            await settingsRepo.saveProfile(profile);
            setAiProfiles(prev => {
                const existing = prev.findIndex(p => p.id === profile.id);
                if (existing >= 0) {
                    const newProfiles = [...prev];
                    newProfiles[existing] = profile;
                    return newProfiles;
                }
                return [...prev, profile];
            });
            setNotifications(prev => [...prev, {
                id: Date.now().toString(),
                type: 'success',
                message: `Saved AI profile: ${profile.name}`
            }]);
        } catch (error: any) {
            setNotifications(prev => [...prev, {
                id: Date.now().toString(),
                type: 'error',
                message: `Error saving AI profile: ${error.message}`
            }]);
        }
    }, [setAiProfiles, setNotifications]);

    const handleDeleteProfile = useCallback(async (id: string) => {
        try {
            await settingsRepo.deleteProfile(id);
            setAiProfiles(prev => prev.filter(p => p.id !== id));
            if (activeProfileId === id) {
                setActiveProfileId(null);
            }
            setNotifications(prev => [...prev, {
                id: Date.now().toString(),
                type: 'success',
                message: 'Deleted AI profile.'
            }]);
        } catch (error: any) {
            setNotifications(prev => [...prev, {
                id: Date.now().toString(),
                type: 'error',
                message: `Error deleting AI profile: ${error.message}`
            }]);
        }
    }, [activeProfileId, setAiProfiles, setNotifications]);

    const activeProfile = aiProfiles.find(p => p.id === activeProfileId) || aiProfiles.find(p => p.isDefault) || null;

    return {
        activeProfile,
        activeProfileId,
        setActiveProfileId,
        handleSaveProfile,
        handleDeleteProfile
    };
};
