/**
 * MineVault — Каталог внешних модов
 * Интеграция с Modrinth и CurseForge
 */

let currentResults = [];
let currentView = 'grid';
let currentUser = null;

// Проверка авторизации
async function checkAuth() {
    try {
        const response = await fetch('/api/auth/me');
        const data = await response.json();
        
        if (data.authenticated) {
            currentUser = data.user;
            updateAuthUI();
        }
    } catch (error) {
        console.error('Ошибка проверки авторизации:', error);
    }
}

// Обновление UI авторизации
function updateAuthUI() {
    if (!currentUser) return;
    
    const loginBtn = document.querySelector('.btn-login');
    const logoutBtn = document.querySelector('.btn-logout-header');
    const uploadBtn = document.querySelector('.btn-upload');
    const adminBtn = document.querySelector('.btn-admin');
    const userMenu = document.querySelector('.user-menu');
    
    if (loginBtn) loginBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'block';
    if (uploadBtn) uploadBtn.style.display = 'flex';
    if (userMenu) {
        userMenu.style.display = 'flex';
        userMenu.querySelector('.user-name-display').textContent = currentUser.username;
    }
    
    // Показываем админ-панель для админов и модераторов
    if (adminBtn && (currentUser.role === 'admin' || currentUser.role === 'moderator')) {
        adminBtn.style.display = 'block';
    }
}

// Выход
document.querySelector('.btn-logout-header')?.addEventListener('click', async () => {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
        currentUser = null;
        window.location.reload();
    } catch (error) {
        console.error('Ошибка выхода:', error);
    }
});

// Проверка статуса API при загрузке
async function checkApiStatus() {
    try {
        const response = await fetch('/api/external/status');
        const data = await response.json();
        
        const modrinthIndicator = document.querySelector('.status-indicator.modrinth');
        const curseforgeIndicator = document.querySelector('.status-indicator.curseforge');
        
        if (data.modrinth.available) {
            modrinthIndicator.style.color = '#30b27b';
        } else {
            modrinthIndicator.style.color = '#666';
        }
        
        if (data.curseforge.available && data.curseforge.keyConfigured) {
            curseforgeIndicator.style.color = '#f16436';
        } else {
            curseforgeIndicator.style.color = '#666';
            curseforgeIndicator.textContent = '● CurseForge (требуется ключ)';
        }
    } catch (error) {
        console.error('Ошибка проверки статуса API:', error);
    }
}

// Поиск
async function performSearch() {
    const query = document.getElementById('searchInput').value;
    const category = document.getElementById('categoryFilter').value;
    const source = document.getElementById('sourceFilter').value;
    
    showLoading();
    
    try {
        const url = `/api/external/search?query=${encodeURIComponent(query)}&category=${category}&source=${source}&limit=40`;
        const response = await fetch(url);
        const data = await response.json();
        
        currentResults = data.results || [];
        displayResults(currentResults);
    } catch (error) {
        console.error('Ошибка поиска:', error);
        showError('Ошибка при поиске. Попробуйте позже.');
    }
}

// Загрузка популярных
async function loadPopular() {
    const category = document.getElementById('categoryFilter').value;
    const source = document.getElementById('sourceFilter').value;
    
    showLoading();
    
    try {
        const url = `/api/external/popular?category=${category}&source=${source}&limit=40`;
        const response = await fetch(url);
        const data = await response.json();
        
        currentResults = data.results || [];
        displayResults(currentResults);
    } catch (error) {
        console.error('Ошибка загрузки популярных:', error);
        showError('Ошибка при загрузке. Попробуйте позже.');
    }
}

// Загрузка новых
async function loadNew() {
    const category = document.getElementById('categoryFilter').value;
    const source = document.getElementById('sourceFilter').value;
    
    showLoading();
    
    try {
        const url = `/api/external/new?category=${category}&source=${source}&limit=40`;
        const response = await fetch(url);
        const data = await response.json();
        
        currentResults = data.results || [];
        displayResults(currentResults);
    } catch (error) {
        console.error('Ошибка загрузки новых:', error);
        showError('Ошибка при загрузке. Попробуйте позже.');
    }
}

// Отображение результатов
function displayResults(results) {
    const grid = document.getElementById('resultsGrid');
    const countEl = document.getElementById('resultsCount');
    const noResults = document.getElementById('noResults');
    const loading = document.getElementById('loadingSpinner');
    
    loading.style.display = 'none';
    
    if (!results || results.length === 0) {
        grid.innerHTML = '';
        noResults.style.display = 'block';
        countEl.textContent = '0 результатов';
        return;
    }
    
    noResults.style.display = 'none';
    countEl.textContent = `${results.length} результатов`;
    
    grid.innerHTML = results.map(project => createProjectCard(project)).join('');
    
    // Добавляем обработчики кликов
    grid.querySelectorAll('.project-card').forEach((card, index) => {
        card.addEventListener('click', () => {
            openProjectModal(results[index]);
        });
    });
}

// Создание карточки проекта
function createProjectCard(project) {
    const iconUrl = project.icon_url || '';
    const sourceClass = project.source === 'modrinth' ? 'modrinth' : 'curseforge';
    const sourceName = project.source === 'modrinth' ? 'Modrinth' : 'CurseForge';
    const index = currentResults.findIndex(p => p.id === project.id && p.source === project.source);

    return `
        <div class="project-card ${currentView === 'list' ? 'list-view' : ''}" 
             onclick="openProjectModalByIndex(${index})" 
             style="cursor: pointer;"
             data-index="${index}">
            <div class="card-image">
                ${iconUrl ? `<img src="${iconUrl}" alt="${escapeHtml(project.title)}" onerror="this.parentElement.innerHTML='<svg class=\\'placeholder-icon\\' width=\\'48\\' height=\\'48\\' viewBox=\\'0 0 24 24\\' fill=\\'none\\' stroke=\\'currentColor\\' stroke-width=\\'1.5\\'><rect x=\\'4\\' y=\\'4\\' width=\\'16\\' height=\\'16\\' rx=\\'2\\'/></svg>'">` :
                `<svg class="placeholder-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>`}
                <span class="source-badge ${sourceClass}">${sourceName}</span>
            </div>
            <div class="card-content">
                <h3 class="card-title">${escapeHtml(project.title)}</h3>
                <p class="card-description">${escapeHtml(project.description || 'Без описания')}</p>
                <div class="card-meta">
                    <span class="meta-item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7,10 12,15 17,10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                        </svg>
                        ${formatNumber(project.downloads || 0)}
                    </span>
                    <span class="meta-item">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                            <circle cx="12" cy="7" r="4"/>
                        </svg>
                        ${escapeHtml(project.author || 'Unknown')}
                    </span>
                </div>
            </div>
        </div>
    `;
}

// Открытие модалки по индексу
function openProjectModalByIndex(index) {
    if (index >= 0 && index < currentResults.length) {
        openProjectModal(currentResults[index]);
    }
}

// Открытие модального окна проекта
async function openProjectModal(project) {
    const modal = document.getElementById('projectModal');
    const content = document.getElementById('projectContent');
    
    content.innerHTML = `
        <div class="loading-spinner">
            <div class="spinner"></div>
            <p>Загрузка информации...</p>
        </div>
    `;
    
    modal.style.display = 'flex';
    
    try {
        const response = await fetch(`/api/external/project/${project.source}/${project.id}`);
        const data = await response.json();
        
        if (response.ok) {
            displayProjectDetails(data, project);
        } else {
            content.innerHTML = `
                <div class="no-results">
                    <h3>Ошибка загрузки</h3>
                    <p>${data.error || 'Не удалось загрузить информацию'}</p>
                </div>
            `;
        }
    } catch (error) {
        console.error('Ошибка загрузки проекта:', error);
        content.innerHTML = `
            <div class="no-results">
                <h3>Ошибка</h3>
                <p>Не удалось загрузить информацию о проекте</p>
            </div>
        `;
    }
}

// Отображение деталей проекта
function displayProjectDetails(project, originalProject) {
    const content = document.getElementById('projectContent');
    const sourceClass = project.source === 'modrinth' ? 'modrinth' : 'curseforge';
    const sourceName = project.source === 'modrinth' ? 'Modrinth' : 'CurseForge';
    
    content.innerHTML = `
        <div class="project-header">
            <div class="project-icon">
                ${project.icon_url ? `<img src="${project.icon_url}" alt="${escapeHtml(project.title)}">` : 
                `<svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="4" y="4" width="16" height="16" rx="2"/></svg>`}
            </div>
            <div class="project-info">
                <h2>${escapeHtml(project.title)}</h2>
                <p class="project-author">by ${escapeHtml(project.author || 'Unknown')} • <span class="source-badge ${sourceClass}">${sourceName}</span></p>
                <div class="project-stats">
                    <span class="project-stat">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="7,10 12,15 17,10"/>
                            <line x1="12" y1="15" x2="12" y2="3"/>
                        </svg>
                        ${formatNumber(project.downloads || 0)} загрузок
                    </span>
                    ${project.followers || project.followers === 0 ? `
                    <span class="project-stat">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>
                        </svg>
                        ${formatNumber(project.followers)} подписчиков
                    </span>
                    ` : ''}
                </div>
            </div>
        </div>
        
        <div class="project-description">
            <h3>Описание</h3>
            <p>${escapeHtml(project.description || 'Без описания')}</p>
            ${project.body ? `<div class="project-body">${project.body.substring(0, 2000)}${project.body.length > 2000 ? '...' : ''}</div>` : ''}
        </div>
        
        <div class="project-actions">
            ${project.file?.download_url || project.files?.[0]?.download_url ? `
            <a href="${project.file?.download_url || project.files[0].download_url}" target="_blank" class="btn-download-external">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="7,10 12,15 17,10"/>
                    <line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Скачать файл
            </a>
            ` : ''}
            <a href="${project.url}" target="_blank" class="btn-source">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                    <polyline points="15,3 21,3 21,9"/>
                    <line x1="10" y1="14" x2="21" y2="3"/>
                </svg>
                Страница на ${sourceName}
            </a>
            <button onclick="importToMineVault('${project.id}', '${project.source}')" class="btn-import">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="17,8 12,3 7,8"/>
                    <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                Добавить на MineVault
            </button>
        </div>
        
        ${(project.versions || project.files) && (project.versions || project.files).length > 0 ? `
        <div class="versions-section">
            <h3>Последние версии</h3>
            <div class="version-list">
                ${(project.versions || project.files).slice(0, 10).map((version, index) => `
                    <div class="version-item">
                        <div class="version-info">
                            <span class="version-name">${escapeHtml(version.name || version.version_number)}</span>
                            <span class="version-game">${(version.game_versions || []).slice(0, 5).join(', ')}</span>
                        </div>
                        ${version.download_url ? `
                        <a href="${version.download_url}" target="_blank" class="btn-download-version">Скачать</a>
                        ` : ''}
                    </div>
                `).join('')}
            </div>
        </div>
        ` : ''}
    `;
}

// Импорт проекта на MineVault
async function importToMineVault(projectId, source) {
    try {
        const response = await fetch(`/api/external/project/${source}/${projectId}`);
        const project = await response.json();
        
        if (!response.ok) {
            alert('Ошибка загрузки данных проекта');
            return;
        }
        
        // Проверяем авторизацию
        const authResponse = await fetch('/api/auth/me');
        const authData = await authResponse.json();
        
        if (!authData.authenticated) {
            if (confirm('Для добавления ресурса необходимо войти. Перейти на страницу входа?')) {
                window.location.href = 'login.html';
            }
            return;
        }
        
        // Показываем форму с инструкцией
        const confirmed = confirm(
            `Добавить "${project.title}" на MineVault?\n\n` +
            `Источник: ${source}\n` +
            `Автор: ${project.author || 'Unknown'}\n\n` +
            `⚠️ Для завершения импорта:\n` +
            `1. Скачайте файл с оригинального сайта\n` +
            `2. Перейдите на страницу загрузки\n` +
            `3. Заполните форму и прикрепите файл\n\n` +
            `Открыть страницу загрузки?`
        );
        
        if (!confirmed) return;
        
        // Открываем страницу загрузки с предзаполненными данными
        const category = mapCategory(project.project_type);
        const uploadUrl = `upload.html?import_title=${encodeURIComponent(project.title)}&import_desc=${encodeURIComponent(project.description + '\n\nИсточник: ' + project.url)}&import_category=${category}&import_source_url=${encodeURIComponent(project.url)}`;
        
        window.location.href = uploadUrl;
    } catch (error) {
        console.error('Ошибка импорта:', error);
        alert('Ошибка при импорте: ' + error.message);
    }
}

// Маппинг категорий
function mapCategory(externalCategory) {
    const mapping = {
        'mod': 'mods',
        'mods': 'mods',
        'shader': 'shaders',
        'shaders': 'shaders',
        'resourcepack': 'texture-packs',
        'resourcepacks': 'texture-packs',
        'plugin': 'plugins',
        'world': 'maps',
        'worlds': 'maps'
    };
    return mapping[externalCategory] || 'other';
}

function closeProjectModal() {
    document.getElementById('projectModal').style.display = 'none';
}

// Закрытие по клику на overlay
document.querySelector('#projectModal .modal-overlay')?.addEventListener('click', closeProjectModal);

// Закрытие по Escape
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeProjectModal();
    }
});

// Вспомогательные функции
function showLoading() {
    document.getElementById('loadingSpinner').style.display = 'block';
    document.getElementById('resultsGrid').innerHTML = '';
    document.getElementById('noResults').style.display = 'none';
}

function showError(message) {
    document.getElementById('loadingSpinner').style.display = 'none';
    document.getElementById('resultsGrid').innerHTML = `
        <div class="no-results" style="display: block;">
            <h3>Ошибка</h3>
            <p>${message}</p>
        </div>
    `;
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    }
    if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

// Обработчики событий
document.getElementById('searchBtn')?.addEventListener('click', performSearch);

document.getElementById('searchInput')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        performSearch();
    }
});

document.getElementById('sortFilter')?.addEventListener('change', (e) => {
    switch (e.target.value) {
        case 'search':
            performSearch();
            break;
        case 'popular':
            loadPopular();
            break;
        case 'new':
            loadNew();
            break;
    }
});

document.getElementById('categoryFilter')?.addEventListener('change', () => {
    const sortValue = document.getElementById('sortFilter').value;
    if (sortValue === 'popular') loadPopular();
    else if (sortValue === 'new') loadNew();
});

document.getElementById('sourceFilter')?.addEventListener('change', () => {
    const sortValue = document.getElementById('sortFilter').value;
    if (sortValue === 'popular') loadPopular();
    else if (sortValue === 'new') loadNew();
});

// Переключение вида
document.querySelectorAll('.view-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.view-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        currentView = btn.dataset.view;
        const grid = document.getElementById('resultsGrid');
        
        if (currentView === 'list') {
            grid.classList.add('list-view');
        } else {
            grid.classList.remove('list-view');
        }
        
        if (currentResults.length > 0) {
            displayResults(currentResults);
        }
    });
});

// Инициализация
checkAuth();
checkApiStatus();
loadPopular();

// Обработчики быстрых фильтров
document.querySelectorAll('.quick-filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        // Обновляем активную кнопку
        document.querySelectorAll('.quick-filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        // Обновляем select категории
        const category = btn.dataset.category;
        const categorySelect = document.getElementById('categoryFilter');
        categorySelect.value = category;
        
        // Перезагружаем результаты
        const sortValue = document.getElementById('sortFilter').value;
        if (sortValue === 'popular') loadPopular();
        else if (sortValue === 'new') loadNew();
        else if (sortValue === 'search') performSearch();
    });
});

// Делаем функции глобальными для onclick
window.openProjectModalByIndex = openProjectModalByIndex;
window.importToMineVault = importToMineVault;
window.closeProjectModal = closeProjectModal;
