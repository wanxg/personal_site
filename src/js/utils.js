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

export function stripMarkdown(text) {
    let cleaned = text;
    
    cleaned = cleaned.replace(/```[\s\S]*?```/g, '[code]');
    cleaned = cleaned.replace(/`[^`]+`/g, '[code]');
    
    cleaned = cleaned.replace(/^#{1,6}\s+/gm, '');
    
    cleaned = cleaned.replace(/\*\*([^*]+)\*\*/g, '$1');
    cleaned = cleaned.replace(/\*([^*]+)\*/g, '$1');
    cleaned = cleaned.replace(/__([^_]+)__/g, '$1');
    cleaned = cleaned.replace(/_([^_]+)_/g, '$1');
    
    cleaned = cleaned.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
    
    cleaned = cleaned.replace(/!\[([^\]]*)\]\([^)]+\)/g, '');
    
    cleaned = cleaned.replace(/^\s*[-*+]\s+/gm, '');
    cleaned = cleaned.replace(/^\s*\d+\.\s+/gm, '');
    
    cleaned = cleaned.replace(/\n+/g, ' ').trim();
    
    return cleaned;
}

export function getFirstParagraph(text) {
    const paragraphs = text.split(/\n\n+/);
    for (const p of paragraphs) {
        const stripped = p.trim();
        if (stripped && !stripped.startsWith('#') && !stripped.startsWith('```')) {
            return stripped;
        }
    }
    return text.substring(0, 200);
}

export function getWordCount(text) {
    const cleaned = stripMarkdown(text);
    return cleaned.split(/\s+/).filter(w => w.length > 0).length;
}

export function getReadingTime(text) {
    const words = getWordCount(text);
    const minutes = Math.ceil(words / 200);
    return minutes;
}

export function getFirstImage(text) {
    const match = text.match(/!\[([^\]]*)\]\(([^)]+)\)/);
    if (match) {
        return { url: match[2], alt: match[1] };
    }
    return null;
}

export function getRelativeTime(timestamp) {
    const now = Date.now();
    const diff = now - timestamp;
    
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    
    return formatDate(timestamp);
}

export function sortPosts(posts) {
    return [...posts].sort((a, b) => {
        const aTime = a.updatedAt || a.date;
        const bTime = b.updatedAt || b.date;
        return bTime - aTime;
    });
}

export function getPageTitle(currentFilter) {
    const parts = [];
    
    if (currentFilter.time !== 'all') {
        let label = currentFilter.time.replace('year-', '').replace('month-', '');
        parts.push(label);
    }
    
    if (currentFilter.tag !== 'all') {
        let label = currentFilter.tag.replace('tag-', '');
        if (label === 'None') label = '(No Tags)';
        parts.push(label);
    }
    
    return parts.length > 0 ? parts.join(', ') : 'Recent Posts';
}
