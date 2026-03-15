import { STORAGE_KEY, generateId, formatDate, formatMonthYear, getYear, sanitizeTag, getFirstParagraph, getReadingTime, getWordCount, getFirstImage, getRelativeTime, stripMarkdown, sortPosts, getPageTitle } from './utils.js';
import { loadData, saveData } from './storage.js';
import { initTagsCombo } from './components/tagsCombo.js';
import { initModal, showModal, closeModal } from './components/modal.js';
import { initEditor, togglePreview, updatePreview, saveEditorState, editorUndo, editorRedo, insertMarkdown, insertCodeBlock, resetEditor, getIsPreviewMode } from './components/editor.js';

const POSTS_PER_PAGE = 10;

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
        const escapedCode = code
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
        codeBlocks.push(`<pre class="language-${language}"><code class="language-${language}">${highlighted}</code></pre>`);
        return placeholder;
    });
    
    html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    html = html.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (match, alt, url) => {
        const safeUrl = url.replace(/javascript:/gi, '').replace(/on\w+=/gi, '');
        return `<img src="${safeUrl}" alt="${alt}" class="markdown-image" onerror="this.style.display='none'">`;
    });
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    html = html.replace(/^### (.+)$/gm, '<h3>$1</h3>');
    html = html.replace(/^## (.+)$/gm, '<h2>$1</h2>');
    html = html.replace(/^# (.+)$/gm, '<h1>$1</h1>');
    html = html.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, url) => {
        const safeUrl = url.replace(/javascript:/gi, '').replace(/on\w+=/gi, '');
        return `<a href="${safeUrl}" rel="noopener noreferrer">${text}</a>`;
    });
    html = html.replace(/^\d+\. (.+)$/gm, '<li>$1</li>');
    html = html.replace(/^- (.+)$/gm, '<li>$1</li>');
    html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
    html = html.replace(/\n\n/g, '</p><p>');
    html = '<p>' + html + '</p>';
    
    codeBlocks.forEach((block, i) => {
        html = html.replace(`__CODEBLOCK_${i}__`, block);
    });
    
    if (typeof DOMPurify !== 'undefined') {
        html = DOMPurify.sanitize(html, {
            ADD_ATTR: ['rel'],
            FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input']
        });
    }
    
    return html;
}

window.parseMarkdown = parseMarkdown;

class App {
    constructor() {
        this.data = {
            posts: [],
            currentFilter: { time: 'all', tag: 'all' },
            currentPostId: null,
            visiblePosts: POSTS_PER_PAGE,
            isLoading: false,
            savedScrollPosition: 0
        };
        
        this.floatingBtnTimeout = null;
        
        this.init();
    }

    init() {
        console.log('[App] Initializing...');
        this.data.posts = loadData();
        console.log('[App] Posts loaded:', this.data.posts.length);
        
        initModal();
        initEditor();
        
        this.bindEvents();
        this.renderAll();
        this.updatePageTitle();
        this.initDarkMode();
        initTagsCombo(() => this.getAllTags());
        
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

    getAllTags() {
        const tags = new Set();
        this.data.posts.forEach(post => {
            if (post.tags && post.tags.length > 0) {
                post.tags.forEach(tag => tags.add(tag));
            }
        });
        return Array.from(tags).sort();
    }

    saveData() {
        saveData(this.data.posts);
    }

    bindEvents() {
        console.log('[App] Binding events...');
        
        document.getElementById('logo')?.addEventListener('click', () => {
            this.data.savedScrollPosition = 0;
            this.data.currentFilter = { time: 'all', tag: 'all' };
            this.data.visiblePosts = POSTS_PER_PAGE;
            this.renderTimeFilter();
            this.renderTagFilter();
            this.updatePageTitle();
            this.showPage('home');
        });
        document.getElementById('newPostBtn')?.addEventListener('click', () => this.createNewPost());
        document.getElementById('savePostBtn')?.addEventListener('click', () => this.savePost());
        document.getElementById('cancelEditBtn')?.addEventListener('click', () => this.cancelEdit());
        document.getElementById('deletePostBtn')?.addEventListener('click', () => this.deleteCurrentPost());
        document.getElementById('floatingBackBtn')?.addEventListener('click', () => this.goBackFromPost());
        
        document.getElementById('timeFilter').addEventListener('click', (e) => {
            console.log('[Event] Time filter clicked:', e.target);
            if (e.target.tagName === 'A') {
                e.preventDefault();
                this.data.currentFilter.time = e.target.dataset.filter;
                this.data.visiblePosts = POSTS_PER_PAGE;
                this.renderTimeFilter();
                this.renderPostsList(this.data.posts, 'allPosts');
                this.updatePageTitle();
                this.showPage('posts');
            }
        });
        document.getElementById('tagFilter').addEventListener('click', (e) => {
            console.log('[Event] Tag filter clicked:', e.target);
            if (e.target.tagName === 'A') {
                e.preventDefault();
                const filter = e.target.dataset.filter;
                if (filter === 'all') {
                    this.clearTagFilter();
                } else if (filter) {
                    if (filter === 'tag-None') {
                        this.data.currentFilter.tag = 'tag-None';
                        this.data.visiblePosts = POSTS_PER_PAGE;
                        this.renderTimeFilter();
                        this.renderTagFilter();
                        this.updatePageTitle();
                        this.showPage('posts');
                        this.renderPostsList(this.data.posts, 'allPosts');
                    } else if (filter.startsWith('tag-')) {
                        const tag = filter.replace('tag-', '');
                        this.filterByTag(tag);
                    }
                }
            }
        });
        document.addEventListener('click', (e) => {
            const card = e.target.closest('.card');
            
            if (card) {
                const postId = card.dataset.postId;
                const isTagClick = e.target.closest('.tag');
                
                if (postId && !isTagClick) {
                    this.viewPost(postId);
                    return;
                }
            }
            const tag = e.target.closest('.tag');
            if (tag && tag.dataset.tag) {
                e.stopPropagation();
                this.filterByTag(tag.dataset.tag);
                return;
            }
        });
        window.addEventListener('scroll', () => {
            if (this.isLoading) return;
            
            const scrollPosition = window.scrollY + window.innerHeight;
            const documentHeight = document.documentElement.scrollHeight;
            
            const pageId = document.querySelector('.page.active')?.id;
            if (pageId !== 'homePage' && pageId !== 'postsPage') return;
            
            if (scrollPosition >= documentHeight - 200) {
                this.loadMorePosts();
            }
        });
        document.getElementById('editorContent').addEventListener('input', () => {
            saveEditorState();
            if (getIsPreviewMode()) {
                updatePreview();
            }
        });
    }

    loadMorePosts() {
        const filteredPosts = this.filterPosts(this.data.posts);
        if (this.data.visiblePosts >= filteredPosts.length) return;
        
        this.isLoading = true;
        this.data.visiblePosts += POSTS_PER_PAGE;
        
        const pageId = document.querySelector('.page.active')?.id;
        if (pageId === 'postsPage') {
            this.renderPostsList(this.data.posts, 'allPosts');
        } else if (pageId === 'homePage') {
            this.renderRecentPosts();
        }
        
        this.isLoading = false;
    }

    renderAll() {
        this.renderTimeFilter();
        this.renderTagFilter();
        this.renderRecentPosts();
    }

    updatePageTitle() {
        const title = getPageTitle(this.data.currentFilter);
        const titleElements = document.querySelectorAll('#pageTitle');
        titleElements.forEach(el => el.textContent = title);
    }

    renderRecentPosts() {
        const filteredPosts = sortPosts(this.filterPosts(this.data.posts));
        const recentPosts = filteredPosts.slice(0, this.data.visiblePosts);
        document.getElementById('recentPosts').innerHTML = recentPosts.map(post => this.renderPostCard(post)).join('');
    }

    renderTimeFilter() {
        const timeGroups = {};
        this.data.posts.forEach(post => {
            const year = getYear(post.date);
            if (!timeGroups[year]) timeGroups[year] = [];
            timeGroups[year].push(post);
        });
        const sortedYears = Object.keys(timeGroups).sort((a, b) => b - a);
        let html = `<li><a href="#" class="${this.data.currentFilter.time === 'all' ? 'active' : ''}" data-filter="all">All Posts</a></li>`;
        
        sortedYears.forEach(year => {
            const isYearActive = this.data.currentFilter.time === 'year-' + year;
            html += `<li><a href="#" class="${isYearActive ? 'active' : ''}" data-filter="year-${year}">${year} (${timeGroups[year].length})</a></li>`;
            const months = {};
            timeGroups[year].forEach(post => {
                const monthKey = formatMonthYear(post.date);
                if (!months[monthKey]) months[monthKey] = [];
                months[monthKey].push(post);
            });
            
            Object.keys(months).sort((a, b) => new Date(b) - new Date(a)).forEach(month => {
                const isMonthActive = this.data.currentFilter.time === 'month-' + month;
                html += `<li><a href="#" class="${isMonthActive ? 'active' : ''}" data-filter="month-${month}">&nbsp;&nbsp;${month} (${months[month].length})</a></li>`;
            });
        });
        document.getElementById('timeFilter').innerHTML = html;
    }

    renderTagFilter() {
        const tags = {};
        let noneCount = 0;
        
        this.data.posts.forEach(post => {
            if (post.tags && post.tags.length > 0) {
                post.tags.forEach(tag => {
                    tags[tag] = (tags[tag] || 0) + 1;
                });
            } else {
                noneCount++;
            }
        });
        let html = `<li><a href="#" class="${this.data.currentFilter.tag === 'all' ? 'active' : ''}" data-filter="all" onclick="app.clearTagFilter()">All Tags</a></li>`;
        
        if (noneCount > 0) {
            const isNoneActive = this.data.currentFilter.tag === 'tag-None';
            html += `<li><a href="#" class="${isNoneActive ? 'active' : ''}" data-filter="tag-None">None (${noneCount})</a></li>`;
        }
        
        Object.keys(tags).sort().forEach(tag => {
            const isActive = this.data.currentFilter.tag === 'tag-' + tag;
            html += `<li><a href="#" class="${isActive ? 'active' : ''}" data-filter="tag-${tag}">${tag} (${tags[tag]})</a></li>`;
        });
        document.getElementById('tagFilter').innerHTML = html;
    }

    filterPosts(posts) {
        const f = this.data.currentFilter;
        return posts.filter(post => {
            if (f.time !== 'all') {
                if (f.time.startsWith('year-')) {
                    const year = f.time.replace('year-', '');
                    if (getYear(post.date) !== parseInt(year)) return false;
                } else if (f.time.startsWith('month-')) {
                    const month = f.time.replace('month-', '');
                    if (formatMonthYear(post.date) !== month) return false;
                }
            }
            
            if (f.tag !== 'all') {
                if (f.tag === 'tag-None') {
                    if (post.tags && post.tags.length > 0) return false;
                } else {
                    const tag = f.tag.replace('tag-', '');
                    if (!post.tags || !post.tags.includes(tag)) return false;
                }
            }
            return true;
        });
    }

    renderPostCard(post) {
        const tagsHtml = post.tags 
            ? post.tags.map(t => `<span class="tag" data-tag="${t}">${t}</span>`).join('')
            : '';
        
        const excerpt = stripMarkdown(getFirstParagraph(post.content));
        const readingTime = getReadingTime(post.content);
        const wordCount = getWordCount(post.content);
        const image = getFirstImage(post.content);
        
        const isUpdated = post.updatedAt && post.updatedAt !== post.date;
        const updatedHtml = isUpdated 
            ? `<span class="card-updated">Updated ${getRelativeTime(post.updatedAt)}</span>` 
            : '';
        
        const thumbnailHtml = image 
            ? `<div class="card-thumbnail"><img src="${image.url}" alt="${image.alt}" onerror="this.style.display='none'"></div>` 
            : '';
        
        return `
            <div class="card" data-post-id="${post.id}">
                ${thumbnailHtml}
                <div class="card-header">
                    <div class="card-title">${post.title}</div>
                </div>
                <div class="card-meta">
                    ${formatDate(post.date)} 
                    <span class="card-divider">·</span> 
                    ${readingTime} min read 
                    <span class="card-divider">·</span> 
                    ${wordCount} words
                    ${updatedHtml ? `<span class="card-divider">·</span> ${updatedHtml}` : ''}
                </div>
                <div class="card-excerpt">${excerpt}</div>
                ${tagsHtml ? `<div class="card-tags">${tagsHtml}</div>` : ''}
            </div>
        `;
    }

    renderPostsList(posts, elementId) {
        const filtered = sortPosts(this.filterPosts(posts)).slice(0, this.data.visiblePosts);
        const html = filtered.map(post => this.renderPostCard(post)).join('');
        document.getElementById(elementId).innerHTML = html;
    }

    filterByTag(tag) {
        this.data.currentFilter.tag = 'tag-' + tag;
        this.data.visiblePosts = POSTS_PER_PAGE;
        this.renderTimeFilter();
        this.renderTagFilter();
        this.updatePageTitle();
        this.showPage('posts');
        this.renderPostsList(this.data.posts, 'allPosts');
    }

    clearTagFilter() {
        this.data.currentFilter.tag = 'all';
        this.data.visiblePosts = POSTS_PER_PAGE;
        this.renderTimeFilter();
        this.renderTagFilter();
        this.updatePageTitle();
        this.renderPostsList(this.data.posts, 'allPosts');
    }

    showPage(pageId) {
        console.log('[Page] Showing:', pageId);
        
        if (pageId !== 'view') {
            document.getElementById('floatingBackBtn').classList.add('hidden');
            this.clearFloatingBtnTimer();
            this.removeFloatingBtnScrollListener();
        }
        
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.querySelectorAll('.editor-page').forEach(p => {
            p.classList.remove('active');
            p.style.display = 'none';
        });
        
        if (pageId === 'editor') {
            const editor = document.getElementById('editorPage');
            editor.classList.add('active');
            editor.style.display = 'block';
        } else {
            const page = document.getElementById(pageId + 'Page');
            if (page) {
                page.classList.add('active');
            }
            
            if (pageId === 'home') {
                this.data.currentFilter = { time: 'all', tag: 'all' };
                this.data.visiblePosts = POSTS_PER_PAGE;
                this.renderTimeFilter();
                this.renderTagFilter();
                this.updatePageTitle();
            } else if (pageId === 'posts') {
                this.updatePageTitle();
            }
            
            if (pageId === 'home' || pageId === 'posts') {
                setTimeout(() => {
                    window.scrollTo({ top: this.data.savedScrollPosition });
                }, 0);
            }
        }
        
        window.location.hash = pageId;
    }

    viewPost(id) {
        this.data.savedScrollPosition = window.scrollY;
        window.scrollTo({ top: 0 });
        const post = this.data.posts.find(p => p.id === id);
        if (!post) return;
        
        this.showFloatingBackBtn();
        this.setupFloatingBtnScrollListener();
        
        const tagsHtml = post.tags 
            ? post.tags.map(t => `<span class="tag" onclick="event.stopPropagation();app.filterByTag('${t}')">${t}<span class="remove-tag" onclick="event.stopPropagation();app.removeTagFromPost('${post.id}', '${t}')">&times;</span></span>`).join('')
            : '';
        const addTagHtml = `<span class="tag add-tag" onclick="app.addTagToPost('${post.id}')">+ Add Tag</span>`;
        const html = `
            <div class="note-view">
                <div class="note-view-header">
                    <div class="note-view-title">${post.title}</div>
                </div>
                <div class="note-view-meta">${formatDate(post.date)}</div>
                <div class="note-view-tags">
                    ${tagsHtml}
                    ${addTagHtml}
                </div>
                <div class="note-view-content">${parseMarkdown(post.content)}</div>
                <div class="note-view-footer">
                    <button class="btn btn-primary" onclick="app.editPost('${post.id}')">Edit</button>
                    <button class="btn btn-secondary" onclick="app.showPage('home')">Back</button>
                </div>
            </div>
        `;
        document.getElementById('postView').innerHTML = html;
        
        if (post.tags && post.tags.length > 0) {
            post.tags.forEach(tag => {
                const tagElements = document.querySelectorAll(`#postView .tag[data-tag="${tag}"]`);
                tagElements.forEach(el => {
                    el.addEventListener('click', () => this.filterByTag(tag));
                });
            });
        }
        
        this.showPage('view');
    }

    goBackFromPost() {
        this.clearFloatingBtnTimer();
        document.getElementById('floatingBackBtn').classList.add('hidden');
        this.showPage('home');
    }

    showFloatingBackBtn() {
        this.clearFloatingBtnTimer();
        document.getElementById('floatingBackBtn').classList.remove('hidden');
        
        this.floatingBtnTimeout = setTimeout(() => {
            document.getElementById('floatingBackBtn').classList.add('hidden');
        }, 3000);
    }

    clearFloatingBtnTimer() {
        if (this.floatingBtnTimeout) {
            clearTimeout(this.floatingBtnTimeout);
            this.floatingBtnTimeout = null;
        }
    }

    setupFloatingBtnScrollListener() {
        const handleScroll = () => {
            const pageId = document.querySelector('.page.active')?.id;
            if (pageId === 'viewPage') {
                this.showFloatingBackBtn();
            }
        };
        
        window.addEventListener('scroll', handleScroll);
        this._floatingBtnScrollHandler = handleScroll;
    }

    removeFloatingBtnScrollListener() {
        if (this._floatingBtnScrollHandler) {
            window.removeEventListener('scroll', this._floatingBtnScrollHandler);
            this._floatingBtnScrollHandler = null;
        }
    }

    removeTagFromPost(postId, tagToRemove) {
        const post = this.data.posts.find(p => p.id === postId);
        if (!post) return;
        if (post.tags) {
            post.tags = post.tags.filter(t => t !== tagToRemove);
            this.saveData();
            this.viewPost(postId);
            this.renderAll();
        }
    }

    addTagToPost(postId) {
        showModal(
            'Add Tag',
            'Enter a new tag name:',
            'input',
            (newTag) => {
                const sanitized = sanitizeTag(newTag);
                if (sanitized) {
                    const post = this.data.posts.find(p => p.id === postId);
                    if (post) {
                        if (!post.tags) post.tags = [];
                        if (!post.tags.includes(sanitized)) {
                            post.tags.push(sanitized);
                            this.saveData();
                            this.viewPost(postId);
                            this.renderAll();
                        }
                    }
                }
            }
        );
    }

    createNewPost() {
        window.scrollTo({ top: 0 });
        this.data.currentPostId = null;
        document.body.classList.add('editor-active');
        document.getElementById('editorTitle').value = '';
        document.getElementById('editorContent').value = '';
        document.getElementById('editorTags').value = '';
        document.getElementById('deletePostBtn').style.display = 'none';
        resetEditor();
        this.showPage('editor');
        document.getElementById('editorContent').focus();
        saveEditorState();
    }

    editPost(id) {
        window.scrollTo({ top: 0 });
        const post = this.data.posts.find(p => p.id === id);
        if (!post) return;
        this.data.currentPostId = id;
        document.body.classList.add('editor-active');
        document.getElementById('editorTitle').value = post.title;
        document.getElementById('editorContent').value = post.content;
        document.getElementById('editorTags').value = post.tags ? post.tags.join(', ') : '';
        
        document.getElementById('deletePostBtn').style.display = 'block';
        resetEditor();
        this.showPage('editor');
        saveEditorState();
    }

    savePost() {
        const title = document.getElementById('editorTitle').value.trim();
        const content = document.getElementById('editorContent').value.trim();
        const tagsStr = document.getElementById('editorTags').value;
        const tags = tagsStr 
            ? tagsStr.split(',')
                .map(t => sanitizeTag(t))
                .filter(t => t)
            : [];
        
        if (!title) {
            showModal('Error', 'Please enter a title', 'alert');
            return;
        }
        
        if (!content) {
            showModal('Error', 'Please enter some content', 'alert');
            return;
        }
        
        if (this.data.currentPostId) {
            const post = this.data.posts.find(p => p.id === this.data.currentPostId);
            if (post) {
                post.title = title;
                post.content = content;
                post.tags = tags;
                post.updatedAt = Date.now();
            }
        } else {
            const newPost = {
                id: generateId(),
                title,
                content,
                tags,
                date: Date.now(),
                updatedAt: Date.now()
            };
            this.data.posts.unshift(newPost);
        }
        
        this.saveData();
        document.body.classList.remove('editor-active');
        this.renderAll();
        this.showPage('home');
    }

    deleteCurrentPost() {
        showModal(
            'Delete Post',
            'Are you sure you want to delete this post?',
            'confirm',
            (confirmed) => {
                if (confirmed) {
                    this.data.posts = this.data.posts.filter(p => p.id !== this.data.currentPostId);
                    this.saveData();
                    this.renderAll();
                    this.showPage('home');
                }
            }
        );
    }

    cancelEdit() {
        document.body.classList.remove('editor-active');
        this.showPage('home');
    }

    showModal(title, message, type = 'alert', callback = null) {
        document.getElementById('modalTitle').textContent = title;
        document.getElementById('modalMessage').textContent = message;
        
        const input = document.getElementById('modalInput');
        const actions = document.getElementById('modalActions');
        
        if (type === 'input') {
            input.classList.remove('hidden');
            input.value = '';
        } else {
            input.classList.add('hidden');
        }
        
        if (type === 'confirm') {
            actions.classList.remove('hidden');
        } else if (type === 'alert') {
            actions.classList.add('hidden');
        } else {
            actions.classList.remove('hidden');
        }
        
        this.modalCallback = callback;
        
        document.getElementById('modalOverlay').classList.remove('hidden');
        
        if (type === 'input') {
            input.focus();
        } else if (type === 'alert') {
            setTimeout(() => {
                closeModal();
            }, 1500);
        }
    }

    toggleDarkMode() {
        const isDarkMode = document.body.classList.toggle('dark-mode');
        localStorage.setItem('darkMode', isDarkMode);
        
        const darkModeToggle = document.getElementById('darkModeToggle');
        if (darkModeToggle) {
            darkModeToggle.textContent = isDarkMode ? '☀️' : '🌙';
        }
    }

    initDarkMode() {
        const savedDarkMode = localStorage.getItem('darkMode');
        if (savedDarkMode === 'true') {
            document.body.classList.add('dark-mode');
        }

        const darkModeToggle = document.getElementById('darkModeToggle');
        if (darkModeToggle) {
            darkModeToggle.textContent = savedDarkMode === 'true' ? '☀️' : '🌙';
            darkModeToggle.addEventListener('click', () => {
                this.toggleDarkMode();
            });
        }
    }
}

window.app = new App();
