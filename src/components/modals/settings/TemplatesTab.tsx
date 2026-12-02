import React, { useState } from 'react';
import type { FolderTemplate, FolderStructureNode } from '@/types';
import { LayersIcon, FolderIcon, SparklesIcon, PlusIcon, TrashIcon, XIcon } from '@/src/components/ui/Icons';

interface TemplatesTabProps {
    folderTemplates: FolderTemplate[];
    onApplyFolderTemplate: (template: FolderTemplate) => void;
    onSaveFolderTemplate?: (template: FolderTemplate) => void;
    onDeleteFolderTemplate?: (id: string) => void;
    selectedTemplateId?: string | null;
    onSelectedTemplateChange?: (id: string | null) => void;
}

export const TemplatesTab: React.FC<TemplatesTabProps> = ({ 
    folderTemplates = [], 
    onApplyFolderTemplate,
    onSaveFolderTemplate,
    onDeleteFolderTemplate,
    selectedTemplateId,
    onSelectedTemplateChange
}) => {
    const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
    const [draftCustomPrompt, setDraftCustomPrompt] = useState('');
    const [draftTagDrivenPrompt, setDraftTagDrivenPrompt] = useState('');
    const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
    const [newTemplateName, setNewTemplateName] = useState('');
    const [newTemplateDesc, setNewTemplateDesc] = useState('');
    const [newTemplateFolders, setNewTemplateFolders] = useState('');
    const [newCategoryInput, setNewCategoryInput] = useState<Record<string, string>>({});

    const handleOpenDirectives = (template: FolderTemplate) => {
        if (editingTemplateId === template.id) {
            setEditingTemplateId(null);
        } else {
            setEditingTemplateId(template.id);
            setDraftCustomPrompt(template.customPrompt || '');
            setDraftTagDrivenPrompt(template.tagDrivenPrompt || '');
        }
    };

    const handleSaveDirectives = (template: FolderTemplate) => {
        if (onSaveFolderTemplate) {
            onSaveFolderTemplate({
                ...template,
                customPrompt: draftCustomPrompt,
                tagDrivenPrompt: draftTagDrivenPrompt
            });
        }
        setEditingTemplateId(null);
    };

    const handleCreateTemplateSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTemplateName.trim()) return;

        const categories: FolderStructureNode[] = newTemplateFolders
            .split(',')
            .map(c => c.trim())
            .filter(Boolean)
            .map((cat, idx) => ({ id: `tf-${Date.now()}-${idx}`, name: cat, children: [], parentId: null }));

        const newTemplate: FolderTemplate = {
            id: `template-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
            name: newTemplateName.trim(),
            description: newTemplateDesc.trim(),
            structure: categories.length > 0 ? categories : [
                { id: `tf-${Date.now()}-1`, name: 'General', children: [], parentId: null }
            ],
            customPrompt: '',
            tagDrivenPrompt: '',
            createdAt: Date.now(),
            updatedAt: Date.now()
        };

        if (onSaveFolderTemplate) {
            onSaveFolderTemplate(newTemplate);
        }

        setIsCreatingTemplate(false);
        setNewTemplateName('');
        setNewTemplateDesc('');
        setNewTemplateFolders('');
    };

    const handleAddCategory = (template: FolderTemplate) => {
        const cat = newCategoryInput[template.id]?.trim();
        if (!cat || !onSaveFolderTemplate) return;

        const updatedStructure: FolderStructureNode[] = [
            ...template.structure,
            { id: `cat-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`, name: cat, children: [], parentId: null }
        ];

        onSaveFolderTemplate({ ...template, structure: updatedStructure });
        setNewCategoryInput(prev => ({ ...prev, [template.id]: '' }));
    };

    const handleRemoveCategory = (template: FolderTemplate, catId: string) => {
        if (!onSaveFolderTemplate) return;
        const updatedStructure = template.structure.filter(s => s.id !== catId);
        onSaveFolderTemplate({ ...template, structure: updatedStructure });
    };

    return (
        <div className="space-y-8 animate-slideIn pb-10">
            <header className="flex items-center justify-between mb-6">
                <div className="flex items-center space-x-3">
                    <div className="p-2 bg-orange-500/20 rounded-lg">
                        <LayersIcon className="w-5 h-5 text-orange-400" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-white tracking-tight uppercase">Taxonomy Templates</h2>
                        <p className="text-xs text-gray-500 font-mono">ENFORCE SYSTEMATIC TAXONOMIES & HIERARCHIES</p>
                    </div>
                </div>

                <div className="flex items-center space-x-2">
                    {selectedTemplateId && onSelectedTemplateChange && (
                        <button
                            onClick={() => onSelectedTemplateChange(null)}
                            className="px-3 py-1.5 text-xs text-gray-400 hover:text-white bg-white/5 rounded-lg border border-white/10 transition-colors"
                        >
                            Clear Active Template
                        </button>
                    )}
                    <button
                        onClick={() => setIsCreatingTemplate(!isCreatingTemplate)}
                        className="flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-white rounded-lg transition-colors shadow-sm"
                    >
                        <PlusIcon className="w-3.5 h-3.5" />
                        <span>Create Template</span>
                    </button>
                </div>
            </header>

            {/* Create Template Form */}
            {isCreatingTemplate && (
                <section className="bg-gray-900/90 border border-orange-500/30 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xs font-bold text-orange-400 uppercase tracking-wider">New Taxonomy Template</h3>
                        <button onClick={() => setIsCreatingTemplate(false)} className="text-gray-500 hover:text-white">
                            <XIcon className="w-4 h-4" />
                        </button>
                    </div>

                    <form onSubmit={handleCreateTemplateSubmit} className="space-y-3">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            <input
                                type="text"
                                placeholder="Template Name *"
                                value={newTemplateName}
                                onChange={e => setNewTemplateName(e.target.value)}
                                className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                            />
                            <input
                                type="text"
                                placeholder="Root Categories (comma-separated, e.g. Frontend, Backend, Tools)"
                                value={newTemplateFolders}
                                onChange={e => setNewTemplateFolders(e.target.value)}
                                className="bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                            />
                        </div>
                        <input
                            type="text"
                            placeholder="Description"
                            value={newTemplateDesc}
                            onChange={e => setNewTemplateDesc(e.target.value)}
                            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                        />
                        <div className="flex justify-end space-x-2 pt-1">
                            <button
                                type="button"
                                onClick={() => setIsCreatingTemplate(false)}
                                className="px-3 py-1.5 text-xs text-gray-400 hover:text-white rounded-lg"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-4 py-1.5 text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-white rounded-lg transition-colors"
                            >
                                Save Template
                            </button>
                        </div>
                    </form>
                </section>
            )}

            {/* Template Cards */}
            <div className="grid gap-5">
                {(folderTemplates || []).map(template => {
                    const isActive = selectedTemplateId === template.id;

                    return (
                        <div
                            key={template.id}
                            className={`bg-[#121418]/80 border p-6 rounded-2xl transition-all shadow-md relative overflow-hidden flex flex-col ${
                                isActive ? 'border-orange-500/50 ring-1 ring-orange-500/30' : 'border-white/5 hover:border-white/10'
                            }`}
                        >
                            <div className="flex flex-col md:flex-row items-start justify-between relative z-10 mb-5 gap-4">
                                <div className="space-y-3 flex-1">
                                    <div className="flex items-center space-x-2.5">
                                        <h4 className="text-base font-bold text-white tracking-tight">{template.name}</h4>
                                        {isActive && (
                                            <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-orange-500/20 text-orange-400 border border-orange-500/30 uppercase tracking-wider">
                                                Active Template
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-xs text-gray-400 max-w-xl leading-relaxed">
                                        {template.description || 'Systematic knowledge management taxonomy.'}
                                    </p>

                                    <div className="flex items-center space-x-2">
                                        <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider bg-white/5 px-2.5 py-1 rounded-md">
                                            {template.structure.length} Root Folders
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center space-x-2 w-full md:w-auto">
                                    <button 
                                        onClick={() => {
                                            onApplyFolderTemplate(template);
                                            onSelectedTemplateChange?.(template.id);
                                        }} 
                                        className="px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white text-xs font-semibold rounded-lg transition-all shadow-md flex items-center justify-center"
                                    >
                                        <SparklesIcon className="w-3.5 h-3.5 mr-1.5" />
                                        Apply Template
                                    </button>
                                    <button 
                                        onClick={() => handleOpenDirectives(template)}
                                        className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors ${
                                            editingTemplateId === template.id 
                                                ? 'bg-orange-500/10 border-orange-500/30 text-orange-400' 
                                                : 'bg-white/5 border-white/5 hover:bg-white/10 text-gray-400 hover:text-white'
                                        }`}
                                    >
                                        {editingTemplateId === template.id ? 'Close' : 'Directives'}
                                    </button>
                                    {onDeleteFolderTemplate && !['web-dev', 'ai-ml', 'general-knowledge'].includes(template.id) && (
                                        <button
                                            onClick={() => {
                                                if (window.confirm(`Delete template "${template.name}"?`)) {
                                                    onDeleteFolderTemplate(template.id);
                                                }
                                            }}
                                            className="p-2 text-red-400 hover:text-red-300 bg-red-500/10 rounded-lg hover:bg-red-500/20 transition-colors"
                                            title="Delete Template"
                                        >
                                            <TrashIcon className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* Directives Editor with Local Draft State */}
                            {editingTemplateId === template.id && (
                                <div className="p-4 bg-black/40 rounded-xl border border-white/5 space-y-4 my-3 animate-slideDown">
                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                                            Base Engine Instruction
                                        </label>
                                        <textarea 
                                            value={draftCustomPrompt}
                                            onChange={e => setDraftCustomPrompt(e.target.value)}
                                            placeholder="Behavioral directives for standard categorization..."
                                            className="w-full h-20 bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-xs text-gray-200 focus:border-orange-500/50 outline-none resize-none font-medium custom-scrollbar"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                                            Tag-Driven Global Mapping Instruction
                                        </label>
                                        <textarea 
                                            value={draftTagDrivenPrompt}
                                            onChange={e => setDraftTagDrivenPrompt(e.target.value)}
                                            placeholder="Behavioral directives for tag-driven mapping..."
                                            className="w-full h-20 bg-gray-900 border border-gray-700 rounded-lg p-2.5 text-xs text-gray-200 focus:border-orange-500/50 outline-none resize-none font-medium custom-scrollbar"
                                        />
                                    </div>

                                    <div className="flex justify-end pt-1">
                                        <button
                                            onClick={() => handleSaveDirectives(template)}
                                            className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition-colors"
                                        >
                                            Save Directives
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Interactive Category Chips */}
                            <div className="mt-3 flex flex-wrap items-center gap-2 relative z-10">
                                {template.structure.map((f) => (
                                    <span
                                        key={f.id}
                                        className="group/chip text-[10px] font-medium px-2.5 py-1 rounded-md bg-white/5 text-gray-300 border border-white/5 flex items-center space-x-1"
                                    >
                                        <FolderIcon className="w-3 h-3 text-orange-400/80 mr-1" />
                                        <span>{f.name}</span>
                                        <button
                                            onClick={() => handleRemoveCategory(template, f.id)}
                                            className="text-gray-500 hover:text-red-400 ml-1 opacity-0 group-hover/chip:opacity-100 transition-opacity"
                                            title="Remove category"
                                        >
                                            ✕
                                        </button>
                                    </span>
                                ))}

                                {/* Add Category Inline */}
                                <div className="flex items-center space-x-1">
                                    <input
                                        type="text"
                                        placeholder="+ Category"
                                        value={newCategoryInput[template.id] || ''}
                                        onChange={e => setNewCategoryInput({ ...newCategoryInput, [template.id]: e.target.value })}
                                        onKeyDown={e => {
                                            if (e.key === 'Enter') handleAddCategory(template);
                                        }}
                                        className="w-24 bg-gray-900 border border-gray-700 rounded px-2 py-0.5 text-[10px] text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                                    />
                                    <button
                                        onClick={() => handleAddCategory(template)}
                                        className="text-xs text-orange-400 hover:text-orange-300 px-1 font-bold"
                                    >
                                        +
                                    </button>
                                </div>
                            </div>
                        </div>
                    );
                })}

                {folderTemplates.length === 0 && (
                    <div className="text-center py-12 border border-dashed border-white/10 rounded-xl">
                        <p className="text-gray-500 text-xs">No taxonomy templates available.</p>
                    </div>
                )}
            </div>
        </div>
    );
};
