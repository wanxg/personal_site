let editorHistory = { undo: [], redo: [] };
let isPreviewMode = false;
let onChangeCallback = null;

export function getIsPreviewMode() {
    return isPreviewMode;
}

export function initEditor(onChange = null) {
    onChangeCallback = onChange;
    
    document.getElementById('editorContent').addEventListener('keydown', (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
            e.preventDefault();
            if (e.shiftKey) {
                editorRedo();
            } else {
                editorUndo();
            }
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
            e.preventDefault();
            togglePreview();
        }
    });
    
    document.getElementById('editorContent').addEventListener('input', () => {
        saveEditorState();
        if (isPreviewMode) {
            updatePreview();
        }
        if (onChangeCallback) {
            onChangeCallback();
        }
    });
    
    document.getElementById('editorUndo')?.addEventListener('click', editorUndo);
    document.getElementById('editorRedo')?.addEventListener('click', editorRedo);
    document.getElementById('togglePreview')?.addEventListener('click', togglePreview);
    document.getElementById('insertCodeBlock')?.addEventListener('click', () => {
        const lang = document.getElementById('languageSelect')?.value || 'plaintext';
        insertCodeBlock(lang);
    });
    
    document.querySelectorAll('.md-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const before = btn.dataset.before || '';
            const after = btn.dataset.after || '';
            const placeholder = btn.dataset.placeholder || '';
            insertMarkdown(before, after, placeholder);
        });
    });
}

export function togglePreview() {
    isPreviewMode = !isPreviewMode;
    const main = document.getElementById('editorMain');
    const btn = document.getElementById('previewBtn');
    
    if (isPreviewMode) {
        main?.classList.add('preview-only');
        btn?.classList.add('active');
        updatePreview();
    } else {
        main?.classList.remove('preview-only');
        btn?.classList.remove('active');
    }
}

export function updatePreview() {
    const content = document.getElementById('editorContent').value;
    document.getElementById('editorPreview').innerHTML = parseMarkdown(content);
}

export function saveEditorState() {
    const content = document.getElementById('editorContent').value;
    editorHistory.undo.push(content);
    if (editorHistory.undo.length > 50) editorHistory.undo.shift();
    editorHistory.redo = [];
}

export function editorUndo() {
    if (editorHistory.undo.length > 1) {
        editorHistory.redo.push(editorHistory.undo.pop());
        const content = editorHistory.undo[editorHistory.undo.length - 1];
        document.getElementById('editorContent').value = content;
        if (isPreviewMode) {
            updatePreview();
        }
    }
}

export function editorRedo() {
    if (editorHistory.redo.length > 0) {
        const content = editorHistory.redo.pop();
        editorHistory.undo.push(content);
        document.getElementById('editorContent').value = content;
        if (isPreviewMode) {
            updatePreview();
        }
    }
}

export function insertMarkdown(before, after, placeholder = '') {
    const textarea = document.getElementById('editorContent');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    
    const newText = text.substring(0, start) + before + (selected || placeholder) + after + text.substring(end);
    textarea.value = newText;
    
    textarea.focus();
    const newCursorPos = start + before.length + (selected || placeholder).length;
    textarea.setSelectionRange(newCursorPos, newCursorPos);
    
    saveEditorState();
    if (isPreviewMode) {
        updatePreview();
    }
}

export function insertCodeBlock(language) {
    const textarea = document.getElementById('editorContent');
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const text = textarea.value;
    const selected = text.substring(start, end);
    
    const codeBlock = '```' + language + '\n' + (selected || 'code here') + '\n```';
    const newText = text.substring(0, start) + codeBlock + text.substring(end);
    textarea.value = newText;
    
    textarea.focus();
    const newCursorPos = start + codeBlock.length;
    textarea.setSelectionRange(newCursorPos, newCursorPos);
    
    saveEditorState();
    if (isPreviewMode) {
        updatePreview();
    }
}

export function resetEditor() {
    editorHistory = { undo: [], redo: [] };
    isPreviewMode = false;
    document.getElementById('editorMain')?.classList.remove('preview-only');
    document.getElementById('previewBtn')?.classList.remove('active');
}
