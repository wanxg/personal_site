import { STORAGE_KEY } from './utils.js';

export function loadData() {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
            const parsed = JSON.parse(stored);
            return parsed.posts || [];
        }
    } catch (e) {
        console.error('[Storage] Error loading data:', e);
        localStorage.removeItem(STORAGE_KEY);
    }
    return [];
}

export function saveData(posts) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            posts
        }));
    } catch (e) {
        console.error('[Storage] Error saving data:', e);
    }
}
