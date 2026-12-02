import type { Bookmark } from '@/types';

/**
 * Creates mock data for testing/initialization
 * @returns Array of mock bookmarks
 */
export const createMockData = (): Bookmark[] => {
    return [
        // Web Development
        { id: 'bm-1', title: 'React Documentation', url: 'https://react.dev/', parentId: null },
        { id: 'bm-2', title: 'Tailwind CSS Documentation', url: 'https://tailwindcss.com/', parentId: null },
        { id: 'bm-3', title: 'MDN Web Docs', url: 'https://developer.mozilla.org/', parentId: null },
        { id: 'bm-4', title: 'Vite Next Generation Frontend Tooling', url: 'https://vitejs.dev/', parentId: null },
        { id: 'bm-5', title: 'Node.js JavaScript Runtime', url: 'https://nodejs.org/', parentId: null },

        // AI & Machine Learning
        { id: 'bm-6', title: 'Google Gemini API Docs', url: 'https://ai.google.dev/docs', parentId: null },
        { id: 'bm-7', title: 'Hugging Face The AI Community', url: 'https://huggingface.co/', parentId: null },
        { id: 'bm-8', title: 'TensorFlow Machine Learning Platform', url: 'https://www.tensorflow.org/', parentId: null },
        { id: 'bm-9', title: 'PyTorch Deep Learning Platform', url: 'https://pytorch.org/', parentId: null },
        { id: 'bm-10', title: 'Convolutional Neural Network Guide', url: 'https://en.wikipedia.org/wiki/Convolutional_neural_network', parentId: null },

        // Design & UX/UI
        { id: 'bm-11', title: 'Figma Collaborative Design', url: 'https://www.figma.com/', parentId: null },
        { id: 'bm-12', title: 'Dribbble Discover Design Work', url: 'https://dribbble.com/', parentId: null },
        { id: 'bm-13', title: 'Nielsen Norman Group UX Research', url: 'https://www.nngroup.com/', parentId: null },
    
        // Productivity & Tools
        { id: 'bm-14', title: 'Notion Connected Workspace', url: 'https://www.notion.so/', parentId: null },
        { id: 'bm-15', title: 'GitHub Software Development Platform', url: 'https://github.com/', parentId: null },
    
        // DUPLICATE MOCK DATA
        { id: 'bm-16', title: 'React Documentation (Duplicate)', url: 'https://react.dev/', parentId: null },
        { id: 'bm-17', title: 'Figma Mirror', url: 'https://www.figma.com/', parentId: null },
    ];
};
