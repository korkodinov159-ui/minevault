/**
 * MineVault — Скрипт страницы загрузки
 */

let currentUser = null;
let uploadedFile = null;
let uploadedPreview = null;

// Автозаполнение из параметров URL
function fillFromURLParams() {
    const params = new URLSearchParams(window.location.search);
    
    if (params.has('import_title')) {
        document.getElementById('uploadTitle').value = params.get('import_title');
    }
    
    if (params.has('import_desc')) {
        document.getElementById('uploadDescription').value = params.get('import_desc');
    }
    
    if (params.has('import_category')) {
        document.getElementById('uploadCategory').value = params.get('import_category');
    }
    
    if (params.has('import_source_url')) {
        // Добавляем информацию об источнике
        const sourceUrl = params.get('import_source_url');
        const descField = document.getElementById('uploadDescription');
        descField.value = descField.value + '\n\nОригинальная страница: ' + sourceUrl;
    }
}

// Проверка авторизации
async function checkAuth() {
    try {
        const response = await fetch('/api/auth/me');
        const data = await response.json();
        
        if (!data.authenticated) {
            // Сохраняем текущий URL для редиректа после входа
            localStorage.setItem('redirectAfterLogin', window.location.pathname);
            window.location.href = 'login.html';
            return null;
        }
        
        currentUser = data.user;
        updateUserInfo();
        loadStats();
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

// Загрузка статистики
async function loadStats() {
    try {
        const response = await fetch('/api/resources');
        const data = await response.json();
        
        // Примерная статистика (можно улучшить, добавив отдельные эндпоинты)
        document.getElementById('statResources').textContent = data.resources?.length || 0;
        
        // Загружаем общую статистику если пользователь имеет доступ
        if (currentUser.role === 'admin' || currentUser.role === 'moderator') {
            const statsResponse = await fetch('/api/admin/stats');
            const statsData = await statsResponse.json();
            if (statsData.stats) {
                document.getElementById('statResources').textContent = statsData.stats.totalResources;
                document.getElementById('statDownloads').textContent = statsData.stats.totalDownloads;
                document.getElementById('statUsers').textContent = statsData.stats.totalUsers;
            }
        }
    } catch (error) {
        console.error('Ошибка загрузки статистики:', error);
    }
}

// Обработка формы загрузки
const uploadForm = document.getElementById('uploadForm');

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

function handleFileSelect(file, type) {
    // Проверка размера файла
    const maxSize = 50 * 1024 * 1024; // 50MB
    if (file.size > maxSize) {
        showError('Размер файла не должен превышать 50MB');
        return;
    }
    
    if (type === 'file') {
        uploadedFile = file;
        const fileInfo = document.getElementById('fileInfo');
        fileInfo.style.display = 'flex';
        fileInfo.querySelector('.file-name').textContent = file.name;
        fileInfo.querySelector('.file-size').textContent = formatFileSize(file.size);
        hideError();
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

// Обработка отправки формы
uploadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const submitBtn = uploadForm.querySelector('.btn-submit-upload');
    const errorDiv = document.getElementById('uploadError');
    const successDiv = document.getElementById('uploadSuccess');
    
    if (!uploadedFile) {
        showError('Выберите файл для загрузки');
        return;
    }
    
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner">Загрузка...</span>';
    hideError();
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
            successDiv.textContent = '✓ Ресурс успешно загружен и ожидает модерации. После одобрения он появится в каталоге.';
            successDiv.style.display = 'block';
            uploadForm.reset();
            removeFile();
            removePreview();
            
            // Прокрутка к сообщению
            successDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
            
            setTimeout(() => {
                successDiv.style.display = 'none';
                submitBtn.disabled = false;
                submitBtn.innerHTML = `
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="17,8 12,3 7,8"/>
                        <line x1="12" y1="3" x2="12" y2="15"/>
                    </svg>
                    Загрузить на модерацию
                `;
            }, 5000);
        } else {
            throw new Error(data.error);
        }
    } catch (error) {
        showError('Ошибка: ' + error.message);
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                <polyline points="17,8 12,3 7,8"/>
                <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            Загрузить на модерацию
        `;
    }
});

function showError(message) {
    const errorDiv = document.getElementById('uploadError');
    errorDiv.textContent = message;
    errorDiv.style.display = 'block';
    errorDiv.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function hideError() {
    document.getElementById('uploadError').style.display = 'none';
}

// Вспомогательные функции
function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' Б';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' КБ';
    return (bytes / (1024 * 1024)).toFixed(1) + ' МБ';
}

// Добавляем стили для страницы загрузки
const style = document.createElement('style');
style.textContent = `
    .upload-page {
        min-height: 100vh;
        padding-top: var(--header-height);
        padding-bottom: 60px;
    }
    
    .upload-container {
        max-width: 1200px;
        margin: 0 auto;
        padding: 40px 24px;
        display: grid;
        grid-template-columns: 1fr 350px;
        gap: 32px;
    }
    
    .upload-card {
        background: var(--gradient-obsidian);
        border: 1px solid rgba(0, 255, 136, 0.1);
        border-radius: var(--border-radius-lg);
        padding: 32px;
    }
    
    .upload-header {
        margin-bottom: 32px;
    }
    
    .upload-header h1 {
        font-family: 'Orbitron', sans-serif;
        font-size: 28px;
        font-weight: 700;
        color: var(--text-primary);
        margin-bottom: 8px;
    }
    
    .upload-header p {
        color: var(--text-secondary);
        font-size: 15px;
    }
    
    .upload-rules {
        background: var(--bg-obsidian);
        border: 1px solid rgba(0, 255, 136, 0.1);
        border-radius: var(--border-radius);
        padding: 20px;
        margin: 20px 0;
    }
    
    .upload-rules h4 {
        font-family: 'Orbitron', sans-serif;
        font-size: 14px;
        font-weight: 700;
        color: var(--neon-green);
        margin-bottom: 12px;
    }
    
    .upload-rules ul {
        list-style: none;
        padding: 0;
    }
    
    .upload-rules li {
        padding: 8px 0;
        padding-left: 24px;
        position: relative;
        color: var(--text-secondary);
        font-size: 14px;
    }
    
    .upload-rules li::before {
        content: '▸';
        position: absolute;
        left: 0;
        color: var(--neon-green);
    }
    
    .upload-info {
        display: flex;
        flex-direction: column;
        gap: 20px;
    }
    
    .info-card {
        background: var(--gradient-obsidian);
        border: 1px solid rgba(0, 255, 136, 0.1);
        border-radius: var(--border-radius-lg);
        padding: 24px;
    }
    
    .info-card h3 {
        font-family: 'Orbitron', sans-serif;
        font-size: 16px;
        font-weight: 700;
        color: var(--text-primary);
        margin-bottom: 20px;
    }
    
    .info-steps {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
    
    .info-step {
        display: flex;
        gap: 16px;
        align-items: flex-start;
    }
    
    .step-number {
        width: 36px;
        height: 36px;
        background: var(--gradient-neon);
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        font-family: 'Orbitron', sans-serif;
        font-size: 16px;
        font-weight: 700;
        color: #000;
        flex-shrink: 0;
    }
    
    .step-content strong {
        display: block;
        color: var(--text-primary);
        margin-bottom: 4px;
    }
    
    .step-content p {
        color: var(--text-muted);
        font-size: 13px;
        margin: 0;
    }
    
    .upload-stats {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
    
    .upload-stat {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px;
        background: var(--bg-obsidian);
        border-radius: var(--border-radius);
    }
    
    .upload-stat .stat-value {
        font-family: 'Orbitron', sans-serif;
        font-size: 24px;
        font-weight: 700;
        color: var(--neon-green);
    }
    
    .upload-stat .stat-label {
        color: var(--text-muted);
        font-size: 13px;
    }
    
    .spinner {
        display: inline-block;
        animation: spin 1s linear infinite;
    }
    
    @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
    
    @media (max-width: 900px) {
        .upload-container {
            grid-template-columns: 1fr;
        }
        
        .upload-info {
            order: -1;
        }
    }
`;
document.head.appendChild(style);

// Инициализация
checkAuth();
fillFromURLParams();
