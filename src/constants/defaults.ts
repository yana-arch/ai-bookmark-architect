import type { FolderTemplate, AIProfile } from '@/types';

export const DEFAULT_TEMPLATES: FolderTemplate[] = [
    {
        id: 'template-web-dev',
        name: 'Web Development',
        description: 'Structured taxonomy for web development, frontend, backend, and developer tools.',
        structure: [
            {
                id: 'web-frontend',
                name: 'Frontend',
                children: [
                    { id: 'web-react', name: 'React', children: [], parentId: 'web-frontend' },
                    { id: 'web-vue', name: 'Vue.js', children: [], parentId: 'web-frontend' },
                    { id: 'web-angular', name: 'Angular', children: [], parentId: 'web-frontend' },
                    { id: 'web-html-css', name: 'HTML & CSS', children: [], parentId: 'web-frontend' },
                ],
                parentId: null,
            },
            {
                id: 'web-backend',
                name: 'Backend',
                children: [
                    { id: 'web-nodejs', name: 'Node.js', children: [], parentId: 'web-backend' },
                    { id: 'web-python', name: 'Python', children: [], parentId: 'web-backend' },
                    { id: 'web-php', name: 'PHP', children: [], parentId: 'web-backend' },
                    { id: 'web-database', name: 'Databases', children: [], parentId: 'web-backend' },
                ],
                parentId: null,
            },
            {
                id: 'web-tools',
                name: 'Tools & Utilities',
                children: [
                    { id: 'web-build-tools', name: 'Build Tools', children: [], parentId: 'web-tools' },
                    { id: 'web-editors', name: 'Code Editors', children: [], parentId: 'web-tools' },
                    { id: 'web-version-control', name: 'Version Control', children: [], parentId: 'web-tools' },
                ],
                parentId: null,
            },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isDefault: true,
        customPrompt: 'Act as a specialized Web Development Architect. Group technical documentation, repositories, and frameworks into the provided structure.',
        tagDrivenPrompt: "Focus on technical tags like 'react', 'nodejs', 'api', 'frontend', 'backend'. Group these tags logically into the Web Development taxonomy."
    },
    {
        id: 'template-ai-ml',
        name: 'AI & Machine Learning',
        description: 'Comprehensive taxonomy for artificial intelligence, machine learning, and data science.',
        structure: [
            {
                id: 'ai-fundamentals',
                name: 'Fundamentals',
                children: [
                    { id: 'ai-math', name: 'Mathematics', children: [], parentId: 'ai-fundamentals' },
                    { id: 'ai-algorithms', name: 'Algorithms', children: [], parentId: 'ai-fundamentals' },
                    { id: 'ai-concepts', name: 'Core Concepts', children: [], parentId: 'ai-fundamentals' },
                ],
                parentId: null,
            },
            {
                id: 'ai-frameworks',
                name: 'Frameworks & Libraries',
                children: [
                    { id: 'ai-tensorflow', name: 'TensorFlow', children: [], parentId: 'ai-frameworks' },
                    { id: 'ai-pytorch', name: 'PyTorch', children: [], parentId: 'ai-frameworks' },
                    { id: 'ai-keras', name: 'Keras', children: [], parentId: 'ai-frameworks' },
                    { id: 'ai-scikit-learn', name: 'Scikit-learn', children: [], parentId: 'ai-frameworks' },
                ],
                parentId: null,
            },
            {
                id: 'ai-applications',
                name: 'Applications',
                children: [
                    { id: 'ai-nlp', name: 'Natural Language Processing', children: [], parentId: 'ai-applications' },
                    { id: 'ai-computer-vision', name: 'Computer Vision', children: [], parentId: 'ai-applications' },
                    { id: 'ai-robotics', name: 'Robotics', children: [], parentId: 'ai-applications' },
                ],
                parentId: null,
            },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isDefault: true,
        customPrompt: 'Act as an AI Research Librarian. Categorize technical papers, research, and models into the ML hierarchy.',
        tagDrivenPrompt: "Extract specific AI tags like 'LLM', 'neural-networks', 'transformers'. Map them cleanly to the AI/ML folder structure."
    },
    {
        id: 'template-general',
        name: 'General Knowledge',
        description: 'Multi-purpose organizational taxonomy across technology, learning, and productivity.',
        structure: [
            {
                id: 'general-tech',
                name: 'Technology',
                children: [
                    { id: 'general-programming', name: 'Programming', children: [], parentId: 'general-tech' },
                    { id: 'general-ai', name: 'Artificial Intelligence', children: [], parentId: 'general-tech' },
                    { id: 'general-web', name: 'Web & Internet', children: [], parentId: 'general-tech' },
                ],
                parentId: null,
            },
            {
                id: 'general-learning',
                name: 'Learning & Education',
                children: [
                    { id: 'general-tutorials', name: 'Tutorials & Guides', children: [], parentId: 'general-learning' },
                    { id: 'general-courses', name: 'Online Courses', children: [], parentId: 'general-learning' },
                    { id: 'general-documentation', name: 'Documentation', children: [], parentId: 'general-learning' },
                ],
                parentId: null,
            },
            {
                id: 'general-tools',
                name: 'Tools & Productivity',
                children: [
                    { id: 'general-development', name: 'Development Tools', children: [], parentId: 'general-tools' },
                    { id: 'general-design', name: 'Design & Creative', children: [], parentId: 'general-tools' },
                    { id: 'general-productivity', name: 'Productivity & Utilities', children: [], parentId: 'general-tools' },
                ],
                parentId: null,
            },
        ],
        createdAt: Date.now(),
        updatedAt: Date.now(),
        isDefault: true,
        customPrompt: 'General organizer mode. Balance categorization across Technology, Learning, and Tools.',
        tagDrivenPrompt: 'Identify broad tags and distribute them across the three main pillars: Technology, Learning, and Tools.'
    },
];

export const DEFAULT_PROFILES: AIProfile[] = [
    {
        id: 'profile-default',
        name: 'Balanced Organizer (Recommended)',
        isDefault: true,
        systemInstruction: 'You are an intelligent bookmark organizer. Categorize bookmarks into a clean, hierarchical folder structure in English.',
        temperature: 0.2,
        topK: 40,
        topP: 0.95,
        createdAt: Date.now(),
        updatedAt: Date.now(),
    },
    {
        id: 'profile-creative',
        name: 'Creative Architect (Granular)',
        isDefault: true,
        systemInstruction: 'You are an intelligent bookmark organizer. You are encouraged to create clean, granular, and expressive folder categories based on bookmark content.',
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        presencePenalty: 0.1,
        frequencyPenalty: 0.1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
    },
    {
        id: 'profile-strict',
        name: 'Strict Taxonomist (Consolidated)',
        isDefault: true,
        systemInstruction: 'You are a strict taxonomy organizer. Do NOT create redundant folders. Consolidate bookmarks into the most suitable existing high-level folders.',
        temperature: 0.0,
        topK: 1,
        topP: 0.1,
        createdAt: Date.now(),
        updatedAt: Date.now(),
    }
];
