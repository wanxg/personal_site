const STORAGE_KEY = 'personalSpaceData';
const POSTS_PER_PAGE = 10;

function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

function formatDate(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatMonthYear(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
}

function getYear(timestamp) {
    return new Date(timestamp).getFullYear();
}

function parseMarkdown(text) {
    const codeBlocks = [];
    let html = text.replace(/```(\w+)?\n([\s\S]*?)```/g, (match, lang, code) => {
        const language = lang || 'plaintext';
        let highlighted = code.trim();
        try {
            if (Prism && Prism.languages && Prism.languages[language]) {
                highlighted = Prism.highlight(code.trim(), Prism.languages[language], language);
            }
        } catch(e) {
            console.log('Prism highlight error:', e);
        }
        const placeholder = `__CODEBLOCK_${codeBlocks.length}__`;
        codeBlocks.push(`<pre class="language-${language}"><code class="language-${language}">${highlighted}</code></pre>`);
        return placeholder;
    });
    
    html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="markdown-image">');
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
    html = html.replace(/\n\n/g, '</p><p>');
    html = '<p>' + html + '</p>';
    
    codeBlocks.forEach((block, i) => {
        html = html.replace(`__CODEBLOCK_${i}__`, block);
    });
    
    return html;
}

function loadData() {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.posts || [];
    }
    return [];
}

function saveData(posts) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
        posts
    }));
}

class App {
    constructor() {
        this.data = {
            posts: [],
            currentFilter: { time: 'all', tag: 'all' },
            currentPostId: null,
            visiblePosts: POSTS_PER_PAGE,
            isLoading: false
        };
        this.editorHistory = { undo: [], redo: [] };
        this.isPreviewMode = false;
        this.modalCallback = null;
        
        this.init();
    }

    init() {
        console.log('[App] Initializing...');
        this.data.posts = loadData();
        console.log('[App] Posts loaded:', this.data.posts.length);
        this.bindEvents();
        this.bindModalEvents();
        this.renderAll();
        this.initDarkMode();
        this.initTagsCombo();
        
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.querySelectorAll('.editor-page').forEach(p => {
            p.classList.remove('active');
            p.style.display = 'none';
        });
        document.getElementById('homePage').classList.add('active');
        
        const hash = window.location.hash.slice(1);
        if (hash) {
            this.showPage(hash);
        }
        console.log('[App] Ready');
    }
