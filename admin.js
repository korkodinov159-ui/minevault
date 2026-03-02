/**
 * MineVault — Скрипт админ-панели
 */

let currentUser = null;
let uploadedFile = null;
let uploadedPreview = null;

// Проверка авторизации и прав администратора
async function checkAdminAuth() {
    try {
        const response = await fetch('/api/auth/me');
        const data = await response.json();
        
        if (!data.authenticated) {
            window.location.href = 'login.html';
            return null;
        }
        
        if (data.user.role !== 'admin' && data.user.role !== 'moderator') {
            alert('Доступ запрещён. Требуется роль администратора или модератора.');
            window.location.href = 'index.html';
            return null;
        }
        
        currentUser = data.user;
        updateUserInfo();
        return data.user;
    } catch (error) {
        console.error('Ошибка проверки авторизации:', error);
        window.location.href = 'login.html';
        return null;
    }
}

// Обновление информации о пользователе
function updateUserInfo() {
    if (!currentUser) return;
    
    const userInfo = document.getElementById('userInfo');
    const loginBtn = document.getElementById('loginBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    
    userInfo.style.display = 'flex';
    userInfo.querySelector('.user-name').textContent = currentUser.username;
    userInfo.querySelector('.user-role').textContent = currentUser.role === 'admin' ? 'Администратор' : 'Модератор';
    
    loginBtn.style.display = 'none';
    logoutBtn.style.display = 'block';
}

// Выход
document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    try {
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Ошибка выхода:', error);
    }
});

// Переключение вкладок
function setupTabs() {
    const sidebarBtns = document.querySelectorAll('.sidebar-btn');
    const tabs = document.querySelectorAll('.admin-tab');
    
    sidebarBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.dataset.tab;
            
            sidebarBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            tabs.forEach(tab => tab.classList.remove('active'));
            document.getElementById(`${tabId}Tab`).classList.add('active');
            
            // Загрузка данных для вкладки
            loadTabData(tabId);
        });
    });
}

// Загрузка данных для вкладки
function loadTabData(tabId) {
    switch (tabId) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'resources':
            loadResources();
            break;
        case 'pending':
            loadPendingResources();
            break;
        case 'users':
            loadUsers();
            break;
    }
}

// Загрузка дашборда
async function loadDashboard() {
    try {
        const statsResponse = await fetch('/api/admin/stats');
        const statsData = await statsResponse.json();
        
        if (statsData.stats) {
            document.getElementById('dashResources').textContent = statsData.stats.totalResources;
            document.getElementById('dashPending').textContent = statsData.stats.pendingResources;
            document.getElementById('dashDownloads').textContent = statsData.stats.totalDownloads;
            document.getElementById('dashUsers').textContent = statsData.stats.totalUsers;
            
            document.getElementById('totalResources').textContent = statsData.stats.totalResources;
            document.getElementById('totalDownloads').textContent = statsData.stats.totalDownloads;
            document.getElementById('totalUsers').textContent = statsData.stats.totalUsers;
            document.getElementById('pendingBadge').textContent = statsData.stats.pendingResources;
        }
        
        // Загрузка последних ресурсов
        const resourcesResponse = await fetch('/api/admin/resources?status=all');
        const resourcesData = await resourcesResponse.json();
        
        const tbody = document.getElementById('recentResourcesBody');
        tbody.innerHTML = '';
        
        const recentResources = resourcesData.resources.slice(0, 5);
        recentResources.forEach(resource => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(resource.title)}</td>
                <td>${getCategoryName(resource.category)}</td>
                <td>${escapeHtml(resource.author_name)}</td>
                <td><span class="status-badge status-${resource.status}">${getStatusName(resource.status)}</span></td>
                <td>${formatDate(resource.created_at)}</td>
                <td>
                    <div class="action-btns">
                        ${resource.status === 'pending' ? `
                            <button class="action-btn approve" onclick="approveResource('${resource.id}')" title="Одобрить">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                                    <polyline points="20,6 9,17 4,12"/>
                                </svg>
                            </button>
                            <button class="action-btn reject" onclick="rejectResource('${resource.id}')" title="Отклонить">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                                    <line x1="18" y1="6" x2="6" y2="18"/>
                                    <line x1="6" y1="6" x2="18" y2="18"/>
                                </svg>
                            </button>
                        ` : ''}
                        <button class="action-btn delete" onclick="deleteResource('${resource.id}')" title="Удалить">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3,6 5,6 21,6"/>
                                <path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6m3,0V4a2,2,0,0,1,2-2h4a2,2,0,0,1,2,2v2"/>
                            </svg>
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('Ошибка загрузки дашборда:', error);
    }
}

// Загрузка всех ресурсов
async function loadResources() {
    try {
        const filter = document.getElementById('resourceFilter').value;
        const url = filter === 'all' ? '/api/admin/resources' : `/api/admin/resources?status=${filter}`;
        
        const response = await fetch(url);
        const data = await response.json();
        
        const tbody = document.getElementById('allResourcesBody');
        tbody.innerHTML = '';
        
        data.resources.forEach(resource => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(resource.title)}</td>
                <td>${getCategoryName(resource.category)}</td>
                <td>${resource.version || '-'}</td>
                <td>${escapeHtml(resource.author_name)}</td>
                <td>${resource.downloads || 0}</td>
                <td><span class="status-badge status-${resource.status}">${getStatusName(resource.status)}</span></td>
                <td>
                    <div class="action-btns">
                        ${resource.status === 'pending' ? `
                            <button class="action-btn approve" onclick="approveResource('${resource.id}')">✓</button>
                            <button class="action-btn reject" onclick="rejectResource('${resource.id}')">✕</button>
                        ` : ''}
                        <button class="action-btn delete" onclick="deleteResource('${resource.id}')">🗑</button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('Ошибка загрузки ресурсов:', error);
    }
}

// Загрузка ожидающих ресурсов
async function loadPendingResources() {
    try {
        const response = await fetch('/api/admin/resources?status=pending');
        const data = await response.json();
        
        const tbody = document.getElementById('pendingResourcesBody');
        tbody.innerHTML = '';
        
        if (data.resources.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 40px; color: var(--text-muted);">Нет ожидающих ресурсов</td></tr>';
            return;
        }
        
        data.resources.forEach(resource => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(resource.title)}</td>
                <td>${getCategoryName(resource.category)}</td>
                <td>${escapeHtml(resource.author_name)}</td>
                <td>${formatDate(resource.created_at)}</td>
                <td>
                    <div class="action-btns">
                        <button class="action-btn approve" onclick="approveResource('${resource.id}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                                <polyline points="20,6 9,17 4,12"/>
                            </svg>
                        </button>
                        <button class="action-btn reject" onclick="rejectResource('${resource.id}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                                <line x1="18" y1="6" x2="6" y2="18"/>
                                <line x1="6" y1="6" x2="18" y2="18"/>
                            </svg>
                        </button>
                        <button class="action-btn delete" onclick="deleteResource('${resource.id}')">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3,6 5,6 21,6"/>
                                <path d="M19,6v14a2,2,0,0,1-2,2H7a2,2,0,0,1-2-2V6m3,0V4a2,2,0,0,1,2-2h4a2,2,0,0,1,2,2v2"/>
                            </svg>
                        </button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('Ошибка загрузки ожидающих ресурсов:', error);
    }
}

// Загрузка пользователей
async function loadUsers() {
    try {
        const response = await fetch('/api/admin/users');
        const data = await response.json();
        
        const tbody = document.getElementById('usersBody');
        tbody.innerHTML = '';
        
        data.users.forEach(user => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${escapeHtml(user.username)}</td>
                <td>${escapeHtml(user.email)}</td>
                <td><span class="status-badge status-${user.role === 'admin' ? 'approved' : user.role === 'moderator' ? 'pending' : 'rejected'}">${user.role}</span></td>
                <td>${formatDate(user.created_at)}</td>
                <td>
                    <div class="action-btns">
                        ${user.role !== 'admin' && currentUser.role === 'admin' ? `
                            <button class="action-btn" onclick="changeUserRole('${user.id}', 'moderator')" title="Сделать модератором">M</button>
                            <button class="action-btn" onclick="changeUserRole('${user.id}', 'user')" title="Сделать пользователем">U</button>
                        ` : ''}
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
    } catch (error) {
        console.error('Ошибка загрузки пользователей:', error);
    }
}

// Одобрение ресурса
async function approveResource(id) {
    if (!confirm('Одобрить этот ресурс?')) return;
    
    try {
        const response = await fetch(`/api/admin/resources/${id}/approve`, { method: 'PATCH' });
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Ресурс одобрен', 'success');
            loadDashboard();
            loadPendingResources();
            loadResources();
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        console.error('Ошибка одобрения:', error);
        showNotification('Ошибка: ' + error.message, 'error');
    }
}

// Отклонение ресурса
async function rejectResource(id) {
    const reason = prompt('Причина отклонения (необязательно):', '');
    
    try {
        const response = await fetch(`/api/admin/resources/${id}/reject`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reason: reason || '' })
        });
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Ресурс отклонён', 'success');
            loadDashboard();
            loadPendingResources();
            loadResources();
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        console.error('Ошибка отклонения:', error);
        showNotification('Ошибка: ' + error.message, 'error');
    }
}

// Удаление ресурса
async function deleteResource(id) {
    if (!confirm('Вы уверены, что хотите удалить этот ресурс? Это действие нельзя отменить.')) return;
    
    try {
        const response = await fetch(`/api/admin/resources/${id}`, { method: 'DELETE' });
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Ресурс удалён', 'success');
            loadDashboard();
            loadPendingResources();
            loadResources();
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        console.error('Ошибка удаления:', error);
        showNotification('Ошибка: ' + error.message, 'error');
    }
}

// Изменение роли пользователя
async function changeUserRole(userId, newRole) {
    if (!confirm(`Изменить роль пользователя на "${newRole}"?`)) return;
    
    try {
        const response = await fetch(`/api/admin/users/${userId}/role`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: newRole })
        });
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Роль изменена', 'success');
            loadUsers();
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        console.error('Ошибка изменения роли:', error);
        showNotification('Ошибка: ' + error.message, 'error');
    }
}

// Обработка формы загрузки
const uploadForm = document.getElementById('uploadForm');
if (uploadForm) {
    // Drag & Drop для файла
    const fileDropZone = document.getElementById('fileDropZone');
    const uploadFile = document.getElementById('uploadFile');
    
    fileDropZone.addEventListener('click', () => uploadFile.click());
    
    fileDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        fileDropZone.classList.add('dragover');
    });
    
    fileDropZone.addEventListener('dragleave', () => {
        fileDropZone.classList.remove('dragover');
    });
    
    fileDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        fileDropZone.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files[0], 'file');
        }
    });
    
    uploadFile.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelect(e.target.files[0], 'file');
        }
    });
    
    // Drag & Drop для превью
    const previewDropZone = document.getElementById('previewDropZone');
    const uploadPreview = document.getElementById('uploadPreview');
    
    previewDropZone.addEventListener('click', () => uploadPreview.click());
    
    previewDropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        previewDropZone.classList.add('dragover');
    });
    
    previewDropZone.addEventListener('dragleave', () => {
        previewDropZone.classList.remove('dragover');
    });
    
    previewDropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        previewDropZone.classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files[0], 'preview');
        }
    });
    
    uploadPreview.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelect(e.target.files[0], 'preview');
        }
    });
    
    // Обработка отправки формы
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const submitBtn = uploadForm.querySelector('.btn-submit-upload');
        const errorDiv = document.getElementById('uploadError');
        const successDiv = document.getElementById('uploadSuccess');
        
        if (!uploadedFile) {
            errorDiv.textContent = 'Выберите файл для загрузки';
            errorDiv.style.display = 'block';
            return;
        }
        
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="spinner">Загрузка...</span>';
        errorDiv.style.display = 'none';
        successDiv.style.display = 'none';
        
        const formData = new FormData();
        formData.append('title', document.getElementById('uploadTitle').value);
        formData.append('category', document.getElementById('uploadCategory').value);
        formData.append('description', document.getElementById('uploadDescription').value);
        formData.append('version', document.getElementById('uploadVersion').value);
        formData.append('file', uploadedFile);
        if (uploadedPreview) {
            formData.append('preview', uploadedPreview);
        }
        
        try {
            const response = await fetch('/api/resources/upload-with-image', {
                method: 'POST',
                body: formData
            });
            
            const data = await response.json();
            
            if (response.ok) {
                successDiv.textContent = 'Ресурс успешно загружен и ожидает модерации';
                successDiv.style.display = 'block';
                uploadForm.reset();
                removeFile();
                removePreview();
                
                setTimeout(() => {
                    successDiv.style.display = 'none';
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = `
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                            <polyline points="17,8 12,3 7,8"/>
                            <line x1="12" y1="3" x2="12" y2="15"/>
                        </svg>
                        Загрузить ресурс
                    `;
                }, 3000);
            } else {
                throw new Error(data.error);
            }
        } catch (error) {
            errorDiv.textContent = 'Ошибка: ' + error.message;
            errorDiv.style.display = 'block';
            submitBtn.disabled = false;
            submitBtn.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                    <polyline points="17,8 12,3 7,8"/>
                    <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
                Загрузить ресурс
            `;
        }
    });
}

function handleFileSelect(file, type) {
    if (type === 'file') {
        uploadedFile = file;
        const fileInfo = document.getElementById('fileInfo');
        fileInfo.style.display = 'flex';
        fileInfo.querySelector('.file-name').textContent = file.name;
        fileInfo.querySelector('.file-size').textContent = formatFileSize(file.size);
    } else {
        uploadedPreview = file;
        const previewInfo = document.getElementById('previewInfo');
        previewInfo.style.display = 'flex';
        previewInfo.querySelector('.file-name').textContent = file.name;
    }
}

function removeFile() {
    uploadedFile = null;
    document.getElementById('fileInfo').style.display = 'none';
    document.getElementById('uploadFile').value = '';
}

function removePreview() {
    uploadedPreview = null;
    document.getElementById('previewInfo').style.display = 'none';
    document.getElementById('uploadPreview').value = '';
}

// Вспомогательные функции
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function getCategoryName(category) {
    const categories = {
        'mods': 'Моды',
        'maps': 'Карты',
        'texture-packs': 'Текстур-паки',
        'shaders': 'Шейдеры',
        'plugins': 'Плагины',
        'other': 'Другое'
    };
    return categories[category] || category;
}

function getStatusName(status) {
    const statuses = {
        'approved': 'Одобрен',
        'pending': 'Ожидает',
        'rejected': 'Отклонён'
    };
    return statuses[status] || status;
}

function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: '2-digit'
    });
}

function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' Б';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' КБ';
    return (bytes / (1024 * 1024)).toFixed(1) + ' МБ';
}

function showNotification(message, type) {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        padding: 16px 24px;
        background: ${type === 'success' ? 'rgba(0, 255, 136, 0.2)' : 'rgba(255, 82, 82, 0.2)'};
        border: 1px solid ${type === 'success' ? 'var(--neon-green)' : '#ff5252'};
        border-radius: 8px;
        color: ${type === 'success' ? 'var(--neon-green)' : '#ff5252'};
        font-family: 'Rajdhani', sans-serif;
        font-weight: 600;
        z-index: 3000;
        animation: slideIn 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Добавляем анимации
const style = document.createElement('style');
style.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
`;
document.head.appendChild(style);

// Фильтр ресурсов
document.getElementById('resourceFilter')?.addEventListener('change', loadResources);

// Инициализация
checkAdminAuth().then(user => {
    if (user) {
        setupTabs();
        loadDashboard();
    }
});
