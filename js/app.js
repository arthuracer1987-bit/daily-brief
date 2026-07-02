/**
 * Daily Brief App - 每日早报交互逻辑
 */

// ===== State =====
let currentData = null;
let currentDate = '2026-07-02';
let favorites = JSON.parse(localStorage.getItem('db_favorites') || '[]');
let untrustedSources = JSON.parse(localStorage.getItem('db_untrusted') || '[]');

// ===== DOM Elements =====
const els = {
    currentDate: document.getElementById('currentDate'),
    tabs: document.querySelectorAll('.tab-btn'),
    sections: document.querySelectorAll('.content-section'),
    listAi: document.getElementById('list-ai'),
    listChina: document.getElementById('list-china'),
    listGlobal: document.getElementById('list-global'),
    countAi: document.getElementById('count-ai'),
    countChina: document.getElementById('count-china'),
    countGlobal: document.getElementById('count-global'),
    btnFavorites: document.getElementById('btnFavorites'),
    btnUntrusted: document.getElementById('btnUntrusted'),
    btnArchive: document.getElementById('btnArchive'),
    btnRefresh: document.getElementById('btnRefresh'),
    modalFavorites: document.getElementById('modalFavorites'),
    modalUntrusted: document.getElementById('modalUntrusted'),
    modalArchive: document.getElementById('modalArchive'),
    modalDetail: document.getElementById('modalDetail'),
    favoritesList: document.getElementById('favoritesList'),
    untrustedList: document.getElementById('untrustedList'),
    archiveCalendar: document.getElementById('archiveCalendar'),
    detailTitle: document.getElementById('detailTitle'),
    detailBody: document.getElementById('detailBody'),
    toast: document.getElementById('toast')
};

// ===== Initialization =====
document.addEventListener('DOMContentLoaded', () => {
    loadData();
    bindEvents();
});

// ===== Data Loading =====
async function loadData(date = currentDate) {
    try {
        const response = await fetch(`archive/${date}.json`);
        if (!response.ok) throw new Error('Data not found');
        currentData = await response.json();
        currentDate = date;
        renderAll();
        updateDateDisplay();
        showToast(`已加载 ${formatDate(date)} 的早报`);
    } catch (err) {
        console.error('Failed to load data:', err);
        showToast('加载数据失败，请检查网络连接', 'error');
    }
}

function updateDateDisplay() {
    const d = new Date(currentDate);
    els.currentDate.textContent = `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`;
}

function formatDate(dateStr) {
    const d = new Date(dateStr);
    return `${d.getFullYear()}年${d.getMonth()+1}月${d.getDate()}日`;
}

// ===== Rendering =====
function renderAll() {
    if (!currentData) return;
    
    renderSection('ai', currentData.ai || [], els.listAi);
    renderSection('china_economy', currentData.china_economy || [], els.listChina);
    renderSection('global_highlights', currentData.global_highlights || [], els.listGlobal);
    
    els.countAi.textContent = (currentData.ai || []).length;
    els.countChina.textContent = (currentData.china_economy || []).length;
    els.countGlobal.textContent = (currentData.global_highlights || []).length;
}

function renderSection(sectionKey, items, container) {
    if (!items.length) {
        container.innerHTML = '<p class="empty-state">暂无数据</p>';
        return;
    }
    
    container.innerHTML = items.map((item, index) => {
        const id = item.id || `${sectionKey}-${index}`;
        const isFav = isFavorited(id);
        const isUntrusted = isSourceUntrusted(item.source);
        const typeClass = sectionKey === 'ai' ? 'type-ai' : 
                         sectionKey === 'china_economy' ? 'type-economy' : 'type-global';
        
        return `
            <article class="article-card ${isFav ? 'favorited' : ''} ${isUntrusted ? 'untrusted-source' : ''}" 
                     data-id="${id}" data-section="${sectionKey}" data-index="${index}">
                <div class="article-header">
                    <h3 class="article-title">${escapeHtml(item.title)}</h3>
                    <button class="btn-favorite ${isFav ? 'active' : ''}" data-id="${id}" title="收藏">
                        ${isFav ? '❤️' : '🤍'}
                    </button>
                </div>
                <div class="article-meta">
                    <span class="article-source">${escapeHtml(item.source || '未知来源')}</span>
                    ${(item.tags || []).map(t => `<span class="article-tag ${typeClass}">${escapeHtml(t)}</span>`).join('')}
                    ${item.subcategory ? `<span class="article-tag ${typeClass}">${escapeHtml(item.subcategory)}</span>` : ''}
                    ${item.type ? `<span class="article-tag ${typeClass}">${escapeHtml(item.type)}</span>` : ''}
                </div>
                <p class="article-summary">${escapeHtml(item.summary || '')}</p>
                <div class="article-actions">
                    <button class="btn-action primary" onclick="showDetail('${sectionKey}', ${index})">
                        📖 查看详情
                    </button>
                    ${item.url ? `<a href="${escapeHtml(item.url)}" target="_blank" class="btn-action">🔗 原文</a>` : ''}
                    <button class="btn-action danger" onclick="toggleUntrusted('${escapeHtml(item.source || '')}')">
                        ${isSourceUntrusted(item.source) ? '✓ 已标记' : '🚫 不可信'}
                    </button>
                </div>
            </article>
        `;
    }).join('');
    
    // Bind favorite clicks
    container.querySelectorAll('.btn-favorite').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.stopPropagation();
            const id = btn.dataset.id;
            const card = btn.closest('.article-card');
            const section = card.dataset.section;
            const index = parseInt(card.dataset.index);
            toggleFavorite(id, section, index);
        });
    });
    
    // Card click to expand
    container.querySelectorAll('.article-card').forEach(card => {
        card.addEventListener('click', (e) => {
            if (e.target.closest('.btn-favorite') || e.target.closest('.btn-action')) return;
            card.classList.toggle('expanded');
        });
    });
}

// ===== Favorites =====
function isFavorited(id) {
    return favorites.some(f => f.id === id);
}

function toggleFavorite(id, section, index) {
    const item = getItemById(section, index);
    if (!item) return;
    
    const existing = favorites.findIndex(f => f.id === id);
    if (existing >= 0) {
        favorites.splice(existing, 1);
        showToast('已取消收藏');
    } else {
        favorites.push({
            id,
            title: item.title,
            source: item.source,
            section,
            url: item.url,
            date: currentDate,
            addedAt: new Date().toISOString()
        });
        showToast('❤️ 已收藏');
    }
    
    localStorage.setItem('db_favorites', JSON.stringify(favorites));
    renderAll();
    if (els.modalFavorites.classList.contains('active')) {
        renderFavorites();
    }
}

function renderFavorites() {
    if (!favorites.length) {
        els.favoritesList.innerHTML = '<p class="empty-state">暂无收藏文章<br><small>点击文章旁的 ❤️ 即可收藏</small></p>';
        return;
    }
    
    els.favoritesList.innerHTML = favorites.map(f => `
        <div class="favorite-item">
            <div class="item-info">
                <div class="item-title">${escapeHtml(f.title)}</div>
                <div class="item-meta">${escapeHtml(f.source || '')} · ${formatDate(f.date)}</div>
            </div>
            <div class="item-actions">
                ${f.url ? `<a href="${escapeHtml(f.url)}" target="_blank" class="btn-action">🔗</a>` : ''}
                <button class="btn-action danger" onclick="removeFavorite('${f.id}')">🗑️</button>
            </div>
        </div>
    `).join('');
}

function removeFavorite(id) {
    favorites = favorites.filter(f => f.id !== id);
    localStorage.setItem('db_favorites', JSON.stringify(favorites));
    renderFavorites();
    renderAll();
    showToast('已取消收藏');
}

// ===== Untrusted Sources =====
function isSourceUntrusted(source) {
    if (!source) return false;
    return untrustedSources.some(u => source.includes(u.name) || u.name.includes(source));
}

function toggleUntrusted(sourceName) {
    if (!sourceName) return;
    
    const existing = untrustedSources.findIndex(u => u.name === sourceName);
    if (existing >= 0) {
        untrustedSources.splice(existing, 1);
        showToast(`已将 "${sourceName}" 从不可信列表移除`);
    } else {
        untrustedSources.push({
            name: sourceName,
            date: currentDate,
            addedAt: new Date().toISOString()
        });
        showToast(`🚫 已标记 "${sourceName}" 为不可信来源`);
    }
    
    localStorage.setItem('db_untrusted', JSON.stringify(untrustedSources));
    renderAll();
    if (els.modalUntrusted.classList.contains('active')) {
        renderUntrusted();
    }
}

function renderUntrusted() {
    if (!untrustedSources.length) {
        els.untrustedList.innerHTML = '<p class="empty-state">暂无标记的不可信来源<br><small>点击文章旁的 🚫 即可标记</small></p>';
        return;
    }
    
    els.untrustedList.innerHTML = untrustedSources.map(u => `
        <div class="untrusted-item">
            <div class="item-info">
                <div class="item-title">${escapeHtml(u.name)}</div>
                <div class="item-meta">标记于 ${formatDate(u.date)}</div>
            </div>
            <div class="item-actions">
                <button class="btn-action" onclick="restoreTrusted('${escapeHtml(u.name)}')">✓ 恢复信任</button>
            </div>
        </div>
    `).join('');
}

function restoreTrusted(name) {
    untrustedSources = untrustedSources.filter(u => u.name !== name);
    localStorage.setItem('db_untrusted', JSON.stringify(untrustedSources));
    renderUntrusted();
    renderAll();
    showToast(`已恢复 "${name}" 为可信来源`);
}

// ===== Detail View =====
function showDetail(section, index) {
    const item = getItemById(section, index);
    if (!item) return;
    
    els.detailTitle.textContent = item.title;
    els.detailBody.innerHTML = `
        <div class="detail-source">
            <span class="article-tag type-ai">${escapeHtml(item.source || '未知来源')}</span>
            ${(item.tags || []).map(t => `<span class="article-tag">${escapeHtml(t)}</span>`).join('')}
            ${item.subcategory ? `<span class="article-tag">${escapeHtml(item.subcategory)}</span>` : ''}
            ${item.type ? `<span class="article-tag">${escapeHtml(item.type)}</span>` : ''}
            ${item.published ? `<span class="article-tag">📅 ${item.published}</span>` : ''}
        </div>
        <div class="detail-summary">${escapeHtml(item.summary || '')}</div>
        <div class="detail-links">
            ${item.url ? `<a href="${escapeHtml(item.url)}" target="_blank" class="btn-action primary">🔗 查看原文</a>` : ''}
            <button class="btn-action" onclick="copySummary('${escapeHtml(item.summary || '')}')">📋 复制摘要</button>
        </div>
    `;
    
    openModal(els.modalDetail);
}

function copySummary(text) {
    navigator.clipboard.writeText(text).then(() => {
        showToast('已复制到剪贴板');
    }).catch(() => {
        showToast('复制失败', 'error');
    });
}

function getItemById(section, index) {
    if (!currentData) return null;
    const items = currentData[section] || [];
    return items[index] || null;
}

// ===== Archive Calendar =====
function renderCalendar(year, month) {
    const firstDay = new Date(year, month - 1, 1);
    const lastDay = new Date(year, month, 0);
    const daysInMonth = lastDay.getDate();
    const startDay = firstDay.getDay();
    
    let html = '';
    
    // Day headers
    const dayNames = ['日', '一', '二', '三', '四', '五', '六'];
    dayNames.forEach(d => {
        html += `<div class="calendar-day empty" style="font-weight:600;color:var(--text-muted)">${d}</div>`;
    });
    
    // Empty cells before first day
    for (let i = 0; i < startDay; i++) {
        html += '<div class="calendar-day empty"></div>';
    }
    
    // Days
    for (let day = 1; day <= daysInMonth; day++) {
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
        const hasData = dateStr === currentDate; // Simplified - in real app check archive
        const isSelected = dateStr === currentDate;
        
        html += `<div class="calendar-day ${hasData ? 'has-data' : ''} ${isSelected ? 'selected' : ''}" 
                      onclick="loadDate('${dateStr}')">${day}</div>`;
    }
    
    els.archiveCalendar.innerHTML = html;
}

function loadDate(dateStr) {
    loadData(dateStr);
    closeModal(els.modalArchive);
}

// ===== Modal Management =====
function openModal(modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
}

function closeModal(modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
}

function closeAllModals() {
    [els.modalFavorites, els.modalUntrusted, els.modalArchive, els.modalDetail].forEach(closeModal);
}

// ===== Toast =====
function showToast(message, type = 'info') {
    els.toast.textContent = message;
    els.toast.className = 'toast show';
    
    if (type === 'error') {
        els.toast.style.borderColor = 'var(--accent-red)';
    } else {
        els.toast.style.borderColor = 'var(--border)';
    }
    
    setTimeout(() => {
        els.toast.classList.remove('show');
    }, 2500);
}

// ===== Event Binding =====
function bindEvents() {
    // Tab switching
    els.tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const section = tab.dataset.section;
            
            els.tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            els.sections.forEach(s => s.classList.remove('active'));
            document.getElementById(`section-${section}`).classList.add('active');
        });
    });
    
    // Modal triggers
    els.btnFavorites.addEventListener('click', () => {
        renderFavorites();
        openModal(els.modalFavorites);
    });
    
    els.btnUntrusted.addEventListener('click', () => {
        renderUntrusted();
        openModal(els.modalUntrusted);
    });
    
    els.btnArchive.addEventListener('click', () => {
        renderCalendar(2026, 7);
        openModal(els.modalArchive);
    });
    
    els.btnRefresh.addEventListener('click', () => {
        loadData(currentDate);
    });
    
    // Modal close buttons
    document.querySelectorAll('.modal-close').forEach(btn => {
        btn.addEventListener('click', () => {
            closeModal(btn.closest('.modal'));
        });
    });
    
    // Click outside modal to close
    [els.modalFavorites, els.modalUntrusted, els.modalArchive, els.modalDetail].forEach(modal => {
        modal.addEventListener('click', (e) => {
            if (e.target === modal) closeModal(modal);
        });
    });
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeAllModals();
        if (e.key === '1') switchTab('ai');
        if (e.key === '2') switchTab('china');
        if (e.key === '3') switchTab('global');
    });
}

function switchTab(section) {
    const tab = document.querySelector(`.tab-btn[data-section="${section}"]`);
    if (tab) tab.click();
}

// ===== Utility =====
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ===== Export for inline handlers =====
window.showDetail = showDetail;
window.toggleUntrusted = toggleUntrusted;
window.removeFavorite = removeFavorite;
window.restoreTrusted = restoreTrusted;
window.loadDate = loadDate;
window.copySummary = copySummary;
