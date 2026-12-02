import React, { useState } from 'react';
import type { ApiConfig, ApiKeyStatus } from '@/types';
import { TerminalIcon, PowerIcon, TrashIcon, SparklesIcon, BoltIcon, AILogoIcon, CogIcon } from '@/src/components/ui/Icons';
import { CustomSelect } from '@/src/components/ui/CustomSelect';

interface ProvidersTabProps {
    apiConfigs: ApiConfig[];
    onSaveApiConfig: (config: ApiConfig) => void;
    onDeleteApiConfig: (id: string) => void;
    onToggleApiConfigStatus: (id: string, status: ApiKeyStatus) => void;
    apiName: string;
    setApiName: (name: string) => void;
    apiKey: string;
    setApiKey: (key: string) => void;
    apiProvider: any;
    setApiProvider: (provider: any) => void;
    apiModel: string;
    setApiModel: (model: string) => void;
    apiUrl: string;
    setApiUrl: (url: string) => void;
    apiEditingId: string | null;
    handleAddApiKey: (e: React.FormEvent) => void;
    onEditApiConfig: (config: ApiConfig) => void;
    onCancelEdit?: () => void;
}

export const ProvidersTab: React.FC<ProvidersTabProps> = ({
    apiConfigs, onDeleteApiConfig, onToggleApiConfigStatus,
    apiName, setApiName, apiKey, setApiKey, apiProvider, setApiProvider,
    apiModel, setApiModel, apiUrl, setApiUrl, apiEditingId, handleAddApiKey,
    onEditApiConfig, onCancelEdit
}) => {
    const [testingId, setTestingId] = useState<string | null>(null);
    const [testResults, setTestResults] = useState<Record<string, { success: boolean; message: string }>>({});

    const providerOptions = [
        { id: 'gemini', label: 'Google Gemini', icon: <SparklesIcon className="w-4 h-4 text-blue-400" /> },
        { id: 'custom-gemini', label: 'Custom (Gemini Compatible)', icon: <TerminalIcon className="w-4 h-4 text-gray-400" /> },
        { id: 'openrouter', label: 'OpenRouter', icon: <BoltIcon className="w-4 h-4 text-purple-400" /> },
        { id: 'openai', label: 'OpenAI', icon: <AILogoIcon className="w-4 h-4 text-emerald-400" /> },
        { id: 'custom-openai', label: 'Custom (OpenAI Compatible)', icon: <TerminalIcon className="w-4 h-4 text-gray-400" /> },
    ];

    const isFormValid = apiName.trim().length > 0 && apiKey.trim().length > 0;

    const handleTestKey = async (config: ApiConfig) => {
        setTestingId(config.id);
        try {
            if (config.provider.includes('gemini')) {
                const endpoint = config.apiUrl || 'https://generativelanguage.googleapis.com';
                const res = await fetch(`${endpoint}/v1beta/models?key=${config.apiKey}`);
                if (res.ok) {
                    setTestResults(prev => ({ ...prev, [config.id]: { success: true, message: 'Valid API Key' } }));
                    onToggleApiConfigStatus(config.id, 'active');
                } else {
                    const errJson = await res.json().catch(() => ({}));
                    const msg = errJson.error?.message || `HTTP ${res.status}`;
                    setTestResults(prev => ({ ...prev, [config.id]: { success: false, message: msg } }));
                }
            } else if (config.provider === 'openrouter') {
                const res = await fetch('https://openrouter.ai/api/v1/auth/key', {
                    headers: { Authorization: `Bearer ${config.apiKey}` }
                });
                if (res.ok) {
                    setTestResults(prev => ({ ...prev, [config.id]: { success: true, message: 'Valid OpenRouter Key' } }));
                    onToggleApiConfigStatus(config.id, 'active');
                } else {
                    setTestResults(prev => ({ ...prev, [config.id]: { success: false, message: `HTTP ${res.status}` } }));
                }
            } else {
                const endpoint = config.apiUrl || 'https://api.openai.com/v1';
                const res = await fetch(`${endpoint}/models`, {
                    headers: { Authorization: `Bearer ${config.apiKey}` }
                });
                if (res.ok) {
                    setTestResults(prev => ({ ...prev, [config.id]: { success: true, message: 'Valid API Key' } }));
                    onToggleApiConfigStatus(config.id, 'active');
                } else {
                    setTestResults(prev => ({ ...prev, [config.id]: { success: false, message: `HTTP ${res.status}` } }));
                }
            }
        } catch (err: any) {
            setTestResults(prev => ({ ...prev, [config.id]: { success: false, message: err.message || 'Network error' } }));
        } finally {
            setTestingId(null);
        }
    };

    return (
        <div className="space-y-8 animate-slideIn pb-10">
            <header className="flex items-center space-x-3 mb-6">
                <div className="p-2 bg-purple-500/20 rounded-lg">
                    <TerminalIcon className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                    <h2 className="text-lg font-bold text-white tracking-tight uppercase">AI Engine Providers</h2>
                    <p className="text-xs text-gray-500 font-mono">MANAGE MULTI-MODEL DISTRIBUTED AI PROVIDERS</p>
                </div>
            </header>

            {/* Provider Form */}
            <section className="bg-gradient-to-br from-white/[0.03] to-transparent border border-white/10 rounded-2xl p-6 relative overflow-hidden group shadow-xl">
                <h3 className="text-xs font-bold text-gray-300 uppercase tracking-wider mb-6 flex items-center">
                    <div className="w-2 h-2 bg-purple-500 rounded-full mr-2.5 shadow-[0_0_10px_rgba(168,85,247,0.8)] animate-pulse"></div>
                    {apiEditingId ? 'Edit Provider Configuration' : 'Add New AI Provider'}
                </h3>

                <form onSubmit={handleAddApiKey} className="space-y-5 relative z-10">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <CustomSelect 
                            label="Provider Type"
                            options={providerOptions}
                            value={apiProvider}
                            onChange={setApiProvider}
                        />
                        
                        <div className="flex flex-col space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-0.5">
                                Provider Name *
                            </label>
                            <input 
                                value={apiName}
                                onChange={e => setApiName(e.target.value)}
                                placeholder="e.g. Gemini 2.5 Flash - Production" 
                                className="bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all placeholder:text-gray-600 shadow-inner"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div className="flex flex-col space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-0.5">
                                Model Identifier
                            </label>
                            <input 
                                value={apiModel}
                                onChange={e => setApiModel(e.target.value)}
                                placeholder={apiProvider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o'} 
                                className="bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all placeholder:text-gray-600 shadow-inner font-mono"
                            />
                        </div>

                        <div className="flex flex-col space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-0.5">
                                API Key *
                            </label>
                            <input 
                                type="password"
                                value={apiKey}
                                onChange={e => setApiKey(e.target.value)}
                                placeholder="••••••••••••••••••••••••••••••••" 
                                className="bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all font-mono placeholder:text-gray-600 shadow-inner"
                            />
                        </div>
                    </div>

                    {apiProvider.includes('custom') && (
                        <div className="flex flex-col space-y-1.5">
                            <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider px-0.5">
                                Custom Gateway URL
                            </label>
                            <input 
                                value={apiUrl}
                                onChange={e => setApiUrl(e.target.value)}
                                placeholder="https://api.gateway.internal/v1" 
                                className="bg-black/30 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white focus:ring-1 focus:ring-purple-500 focus:border-purple-500 outline-none transition-all font-mono placeholder:text-gray-600 shadow-inner"
                            />
                        </div>
                    )}

                    <div className="flex items-center space-x-3 pt-2">
                        {apiEditingId && onCancelEdit && (
                            <button
                                type="button"
                                onClick={onCancelEdit}
                                className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-gray-800 hover:bg-gray-700 text-gray-300 transition-colors"
                            >
                                Cancel Edit
                            </button>
                        )}
                        <button
                            type="submit"
                            disabled={!isFormValid}
                            className={`flex-1 py-2.5 px-5 rounded-xl font-semibold transition-all shadow-md text-xs uppercase tracking-wider ${
                                !isFormValid
                                    ? 'bg-gray-800 text-gray-500 cursor-not-allowed'
                                    : apiEditingId
                                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                                        : 'bg-purple-600 hover:bg-purple-500 text-white'
                            }`}
                        >
                            {apiEditingId ? 'Update Provider' : 'Save Provider'}
                        </button>
                    </div>
                </form>
            </section>

            {/* List of Configured Providers */}
            <section>
                <div className="flex items-center space-x-2 mb-4 px-1">
                    <BoltIcon className="w-4 h-4 text-yellow-400" />
                    <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Configured Providers</h3>
                </div>
                
                <div className="space-y-3">
                    {apiConfigs.map(config => (
                        <div key={config.id} className="flex items-center justify-between bg-[#121418]/80 border border-white/5 p-4 rounded-xl hover:border-white/10 transition-all shadow-sm">
                            <div className="flex items-center space-x-4">
                                <div className={`p-2.5 rounded-lg ${
                                    config.provider.includes('gemini') ? 'bg-blue-500/20 text-blue-400' : 
                                    config.provider.includes('openai') ? 'bg-emerald-500/20 text-emerald-400' : 
                                    'bg-purple-500/20 text-purple-400'
                                }`}>
                                    {config.provider.includes('gemini') ? <SparklesIcon className="w-5 h-5" /> : 
                                     config.provider.includes('openai') ? <AILogoIcon className="w-5 h-5" /> : 
                                     <BoltIcon className="w-5 h-5" />}
                                </div>
                                <div>
                                    <div className="flex items-center space-x-2">
                                        <p className="text-xs font-bold text-white uppercase">{config.name}</p>
                                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider border ${
                                            config.status === 'active' 
                                                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' 
                                                : 'bg-red-500/10 text-red-400 border-red-500/20'
                                        }`}>
                                            {config.status}
                                        </span>
                                    </div>
                                    <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                                        <span className="uppercase text-gray-400 mr-1.5">{config.provider}</span>
                                        <span className="text-gray-600 mr-1.5">/</span>
                                        <span className="text-sky-400 font-semibold">{config.model || 'Default Model'}</span>
                                    </p>
                                    {testResults[config.id] && (
                                        <p className={`text-[10px] mt-1 font-semibold ${testResults[config.id].success ? 'text-emerald-400' : 'text-red-400'}`}>
                                            {testResults[config.id].success ? '✓' : '✕'} {testResults[config.id].message}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center space-x-2">
                                {/* Test Key Button */}
                                <button
                                    onClick={() => handleTestKey(config)}
                                    disabled={testingId === config.id}
                                    className="px-2.5 py-1 text-[11px] font-semibold bg-white/5 hover:bg-white/10 text-gray-300 hover:text-white rounded-lg border border-white/10 transition-colors disabled:opacity-50"
                                >
                                    {testingId === config.id ? 'Testing...' : 'Test Key'}
                                </button>

                                {/* Edit Button - Always Visible */}
                                <button 
                                    onClick={() => onEditApiConfig(config)} 
                                    className="p-1.5 text-gray-400 hover:text-white bg-white/5 rounded-lg hover:bg-white/10 transition-colors"
                                    title="Edit Provider"
                                >
                                    <CogIcon className="w-4 h-4" />
                                </button>

                                {/* Active Toggle */}
                                <button 
                                    onClick={() => onToggleApiConfigStatus(config.id, config.status === 'active' ? 'inactive' : 'active')} 
                                    className={`p-1.5 rounded-lg border transition-colors ${
                                        config.status === 'active' 
                                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                                            : 'bg-white/5 border-white/10 text-gray-600'
                                    }`}
                                    title={config.status === 'active' ? 'Deactivate Provider' : 'Activate Provider'}
                                >
                                    <PowerIcon className="w-4 h-4" />
                                </button>

                                {/* Delete Button - Always Visible */}
                                <button 
                                    onClick={() => {
                                        if (window.confirm(`Delete provider "${config.name}"?`)) {
                                            onDeleteApiConfig(config.id);
                                        }
                                    }} 
                                    className="p-1.5 text-red-400 hover:text-red-300 bg-red-500/10 rounded-lg hover:bg-red-500/20 transition-colors"
                                    title="Delete Provider"
                                >
                                    <TrashIcon className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    ))}

                    {apiConfigs.length === 0 && (
                        <div className="text-center py-12 border border-dashed border-white/10 rounded-xl bg-black/20">
                            <p className="text-gray-500 text-xs font-medium">No AI engine providers configured yet.</p>
                        </div>
                    )}
                </div>
            </section>
        </div>
    );
};
