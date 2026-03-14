import { STORAGE_KEY } from './utils.js';

export function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.posts || [];
    }
    return [];
}

export function saveData(posts) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
        posts
    }));
}
