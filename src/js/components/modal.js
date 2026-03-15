let modalCallback = null;

export function initModal() {
    document.getElementById('modalCancel').addEventListener('click', closeModal);
    document.getElementById('modalConfirm').addEventListener('click', () => {
        const input = document.getElementById('modalInput');
        const value = input.value.trim();
        if (modalCallback) {
            modalCallback(value || true);
        }
        closeModal();
    });
    document.getElementById('modalInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            document.getElementById('modalConfirm').click();
        } else if (e.key === 'Escape') {
            closeModal();
        }
    });
}

export function showModal(title, message, type = 'alert', callback = null) {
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
    
    modalCallback = callback;
    
    document.getElementById('modalOverlay').classList.remove('hidden');
    
    if (type === 'input') {
        input.focus();
    } else if (type === 'alert') {
        setTimeout(() => {
            closeModal();
        }, 1500);
    }
}

export function closeModal() {
    document.getElementById('modalOverlay').classList.add('hidden');
    modalCallback = null;
}
