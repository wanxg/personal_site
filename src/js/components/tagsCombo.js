export function initTagsCombo(getAllTagsFn) {
    const tagsInput = document.getElementById('editorTags');
    const dropdown = document.getElementById('tagsDropdown');

    if (!tagsInput || !dropdown) return;

    let selectedIndex = -1;
    let availableTags = [];

    const updateDropdownPosition = () => {
        const rect = tagsInput.getBoundingClientRect();
        dropdown.style.top = (rect.bottom + window.scrollY) + 'px';
        dropdown.style.left = (rect.left + window.scrollX) + 'px';
    };

    const updateSelectedItem = () => {
        const items = dropdown.querySelectorAll('.tags-dropdown-item');
        items.forEach((item, i) => {
            item.classList.toggle('selected', i === selectedIndex);
        });
    };

    const selectTag = (tag) => {
        const currentValue = tagsInput.value.trim();
        if (currentValue) {
            tagsInput.value = currentValue + ', ' + tag;
        } else {
            tagsInput.value = tag;
        }
        dropdown.classList.remove('show');
        selectedIndex = -1;
        tagsInput.focus();
    };

    const renderDropdown = (tags) => {
        availableTags = tags;
        selectedIndex = -1;
        if (tags.length === 0) {
            dropdown.innerHTML = '<div class="tags-dropdown-empty">No matching tags</div>';
        } else {
            dropdown.innerHTML = tags.map(tag => 
                `<div class="tags-dropdown-item" data-tag="${tag}">${tag}</div>`
            ).join('');
        }
    };

    tagsInput.addEventListener('input', () => {
        const query = tagsInput.value.toLowerCase().trim();
        const allTags = getAllTagsFn();
        const currentTags = tagsInput.value.split(',').map(t => t.trim()).filter(t => t);
        
        let filteredTags = allTags.filter(tag => !currentTags.includes(tag));
        
        if (query) {
            filteredTags = filteredTags.filter(tag => tag.toLowerCase().includes(query));
        }

        renderDropdown(filteredTags);
        updateDropdownPosition();
        dropdown.classList.add('show');
    });

    tagsInput.addEventListener('focus', () => {
        const allTags = getAllTagsFn();
        const currentTags = tagsInput.value.split(',').map(t => t.trim()).filter(t => t);
        const tags = allTags.filter(tag => !currentTags.includes(tag));
        
        renderDropdown(tags);
        updateDropdownPosition();
        dropdown.classList.add('show');
    });

    tagsInput.addEventListener('keydown', (e) => {
        if (!dropdown.classList.contains('show')) return;
        
        const items = dropdown.querySelectorAll('.tags-dropdown-item');
        if (items.length === 0) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            selectedIndex = Math.min(selectedIndex + 1, items.length - 1);
            updateSelectedItem();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            selectedIndex = Math.max(selectedIndex - 1, 0);
            updateSelectedItem();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (selectedIndex >= 0 && selectedIndex < items.length) {
                selectTag(items[selectedIndex].dataset.tag);
            }
        } else if (e.key === 'Escape') {
            dropdown.classList.remove('show');
            selectedIndex = -1;
        }
    });

    dropdown.addEventListener('click', (e) => {
        const item = e.target.closest('.tags-dropdown-item');
        if (item) {
            selectTag(item.dataset.tag);
        }
    });

    document.addEventListener('click', (e) => {
        if (!e.target.closest('.tags-combo')) {
            dropdown.classList.remove('show');
        }
    });
}
