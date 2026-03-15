export const STORAGE_KEY = 'personalSpaceData';

export function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2);
}

export function sanitizeTag(tag) {
    return tag
        .replace(/[<>\"'&]/g, '')
        .trim()
        .slice(0, 50);
}

export function validateTag(tag) {
    const sanitized = sanitizeTag(tag);
    return sanitized.length > 0 && /^[a-zA-Z0-9\s\-_]+$/.test(sanitized);
}

export function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

export function formatMonthYear(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
}

export function getYear(timestamp) {
    return new Date(timestamp).getFullYear();
}
