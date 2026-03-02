/**
 * MineVault Server
 * Backend для платформы обмена файлами Minecraft
 */

require('dotenv').config();

const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const helmet = require('helmet');
const cors = require('cors');

// Импорт парсеров
const modrinthParser = require('./parsers/modrinth');
const curseforgeParser = require('./parsers/curseforge');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================
// Настройка безопасности
// ============================================
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));
app.use(cors({
    origin: true,
    credentials: true
}));

// ============================================
// Настройка хранилища файлов
// ============================================
const uploadsDir = path.join(__dirname, 'uploads');
const resourcesDir = path.join(uploadsDir, 'resources');
const avatarsDir = path.join(uploadsDir, 'avatars');

[uploadsDir, resourcesDir, avatarsDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// ============================================
// Настройка multer для загрузки файлов
// ============================================
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, resourcesDir);
    },
    filename: (req, file, cb) => {
        const uniqueName = `${uuidv4()}${path.extname(file.originalname)}`;
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage,
    limits: {
        fileSize: 50 * 1024 * 1024 // 50MB
    },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ['.jar', '.zip', '.png', '.mcworld', '.mcpack', '.mcaddon'];
        const ext = path.extname(file.originalname).toLowerCase();
        if (allowedTypes.includes(ext)) {
            cb(null, true);
        } else {
            cb(new Error('Недопустимый тип файла'));
        }
    }
});

// ============================================
// Инициализация базы данных
// ============================================
const db = new Database(path.join(__dirname, 'minevault.db'));

// Таблица пользователей
db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        role TEXT DEFAULT 'user',
        avatar TEXT DEFAULT 'default.png',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

// Таблица ресурсов
db.exec(`
    CREATE TABLE IF NOT EXISTS resources (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT,
        category TEXT NOT NULL,
        version TEXT,
        file_name TEXT NOT NULL,
        file_size INTEGER,
        file_path TEXT NOT NULL,
        preview_image TEXT,
        author_id TEXT NOT NULL,
        author_name TEXT NOT NULL,
        downloads INTEGER DEFAULT 0,
        likes INTEGER DEFAULT 0,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (author_id) REFERENCES users(id)
    )
`);

// Таблица загрузок
db.exec(`
    CREATE TABLE IF NOT EXISTS downloads (
        id TEXT PRIMARY KEY,
        user_id TEXT,
        resource_id TEXT NOT NULL,
        downloaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (resource_id) REFERENCES resources(id)
    )
`);

// Таблица лайков
db.exec(`
    CREATE TABLE IF NOT EXISTS likes (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        resource_id TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users(id),
        FOREIGN KEY (resource_id) REFERENCES resources(id),
        UNIQUE(user_id, resource_id)
    )
`);

// Создаем индекс для поиска
db.exec(`CREATE INDEX IF NOT EXISTS idx_resources_category ON resources(category)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_resources_status ON resources(status)`);
db.exec(`CREATE INDEX IF NOT EXISTS idx_users_username ON users(username)`);

// ============================================
// Настройка сессий
// ============================================
app.use(session({
    secret: process.env.SESSION_SECRET || 'minevault-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 дней
    }
}));

// ============================================
// Middleware
// ============================================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname)));
app.use('/uploads', express.static(uploadsDir));

// Middleware для проверки авторизации
const requireAuth = (req, res, next) => {
    if (!req.session.userId) {
        return res.status(401).json({ error: 'Требуется авторизация' });
    }
    next();
};

// Middleware для проверки админ-доступа
const requireAdmin = (req, res, next) => {
    if (!req.session.userId || req.session.userRole !== 'admin') {
        return res.status(403).json({ error: 'Доступ запрещён' });
    }
    next();
};

// Rate limiter для API
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 минут
    max: 100
});
app.use('/api/', apiLimiter);

// ============================================
// API Маршруты
// ============================================

// Регистрация
app.post('/api/auth/register', async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Валидация
        if (!username || !email || !password) {
            return res.status(400).json({ error: 'Все поля обязательны' });
        }

        if (username.length < 3 || username.length > 20) {
            return res.status(400).json({ error: 'Имя пользователя должно быть от 3 до 20 символов' });
        }

        if (password.length < 6) {
            return res.status(400).json({ error: 'Пароль должен быть не менее 6 символов' });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'Некорректный email' });
        }

        // Проверка существования пользователя
        const existingUser = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
        if (existingUser) {
            return res.status(409).json({ error: 'Пользователь с таким именем или email уже существует' });
        }

        // Хэширование пароля
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        // Создание пользователя
        const userId = uuidv4();
        db.prepare(`
            INSERT INTO users (id, username, email, password)
            VALUES (?, ?, ?, ?)
        `).run(userId, username, email, hashedPassword);

        // Создание сессии
        req.session.userId = userId;
        req.session.username = username;
        req.session.userRole = 'user';

        res.json({
            message: 'Регистрация успешна',
            user: {
                id: userId,
                username,
                email,
                role: 'user'
            }
        });
    } catch (error) {
        console.error('Ошибка регистрации:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Вход
app.post('/api/auth/login', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({ error: 'Введите имя пользователя и пароль' });
        }

        // Поиск пользователя
        const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
        if (!user) {
            return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
        }

        // Проверка пароля
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ error: 'Неверное имя пользователя или пароль' });
        }

        // Создание сессии
        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.userRole = user.role;

        res.json({
            message: 'Вход выполнен',
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                role: user.role,
                avatar: user.avatar
            }
        });
    } catch (error) {
        console.error('Ошибка входа:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Выход
app.post('/api/auth/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка выхода' });
        }
        res.json({ message: 'Выход выполнен' });
    });
});

// Проверка сессии
app.get('/api/auth/me', (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({ authenticated: false });
    }

    const user = db.prepare('SELECT id, username, email, role, avatar, created_at FROM users WHERE id = ?').get(req.session.userId);
    if (!user) {
        req.session.destroy();
        return res.status(401).json({ authenticated: false });
    }

    res.json({
        authenticated: true,
        user
    });
});

// Получение ресурсов
app.get('/api/resources', (req, res) => {
    try {
        const { category, search, sort = 'created_at', status = 'approved' } = req.query;
        
        let query = `
            SELECT r.*, u.username as author_name
            FROM resources r
            JOIN users u ON r.author_id = u.id
            WHERE r.status = ?
        `;
        const params = [status];

        if (category) {
            query += ' AND r.category = ?';
            params.push(category);
        }

        if (search) {
            query += ' AND (r.title LIKE ? OR r.description LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        const validSorts = ['created_at', 'downloads', 'likes', 'title'];
        const orderBy = validSorts.includes(sort) ? sort : 'created_at';
        query += ` ORDER BY r.${orderBy} DESC`;

        const resources = db.prepare(query).all(...params);

        res.json({
            resources: resources.map(r => ({
                ...r,
                file_url: `/uploads/resources/${r.file_name}`
            }))
        });
    } catch (error) {
        console.error('Ошибка получения ресурсов:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Получение одного ресурса
app.get('/api/resources/:id', (req, res) => {
    try {
        const resource = db.prepare(`
            SELECT r.*, u.username as author_name
            FROM resources r
            JOIN users u ON r.author_id = u.id
            WHERE r.id = ?
        `).get(req.params.id);

        if (!resource) {
            return res.status(404).json({ error: 'Ресурс не найден' });
        }

        res.json({
            ...resource,
            file_url: `/uploads/resources/${resource.file_name}`
        });
    } catch (error) {
        console.error('Ошибка получения ресурса:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Загрузка ресурса (требуется авторизация)
app.post('/api/resources', requireAuth, upload.single('file'), (req, res) => {
    try {
        const { title, description, category, version, imported_filename } = req.body;

        // Поддержка импортированных файлов
        let fileData = req.file;
        if (imported_filename && !fileData) {
            // Файл уже загружен через прокси
            const filename = imported_filename;
            const filePath = path.join(resourcesDir, filename);
            
            if (!fs.existsSync(filePath)) {
                return res.status(400).json({ error: 'Импортированный файл не найден' });
            }
            
            const stats = fs.statSync(filePath);
            fileData = {
                filename: filename,
                path: filePath,
                size: stats.size
            };
        }

        if (!title || !category || !fileData) {
            return res.status(400).json({ error: 'Название, категория и файл обязательны' });
        }

        const validCategories = ['mods', 'maps', 'texture-packs', 'shaders', 'plugins', 'other'];
        if (!validCategories.includes(category)) {
            return res.status(400).json({ error: 'Недопустимая категория' });
        }

        const resourceId = uuidv4();
        const author = db.prepare('SELECT username FROM users WHERE id = ?').get(req.session.userId);

        db.prepare(`
            INSERT INTO resources (id, title, description, category, version, file_name, file_size, file_path, author_id, author_name)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            resourceId,
            title,
            description || '',
            category,
            version || '',
            fileData.filename,
            fileData.size,
            fileData.path,
            req.session.userId,
            author.username
        );

        res.json({
            message: 'Ресурс загружен и ожидает модерации',
            resource: {
                id: resourceId,
                title,
                category,
                status: 'pending'
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки ресурса:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Загрузка ресурса с изображением
app.post('/api/resources/upload-with-image', requireAuth, upload.fields([
    { name: 'file', maxCount: 1 },
    { name: 'preview', maxCount: 1 }
]), (req, res) => {
    try {
        const { title, description, category, version } = req.body;

        if (!title || !category || !req.files.file) {
            return res.status(400).json({ error: 'Название, категория и файл обязательны' });
        }

        const validCategories = ['mods', 'maps', 'texture-packs', 'shaders', 'plugins', 'other'];
        if (!validCategories.includes(category)) {
            return res.status(400).json({ error: 'Недопустимая категория' });
        }

        const resourceId = uuidv4();
        const author = db.prepare('SELECT username FROM users WHERE id = ?').get(req.session.userId);
        const file = req.files.file[0];
        const preview = req.files.preview ? req.files.preview[0] : null;

        db.prepare(`
            INSERT INTO resources (id, title, description, category, version, file_name, file_size, file_path, preview_image, author_id, author_name)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            resourceId,
            title,
            description || '',
            category,
            version || '',
            file.filename,
            file.size,
            file.path,
            preview ? preview.filename : null,
            req.session.userId,
            author.username
        );

        res.json({
            message: 'Ресурс загружен и ожидает модерации',
            resource: {
                id: resourceId,
                title,
                category,
                status: 'pending'
            }
        });
    } catch (error) {
        console.error('Ошибка загрузки ресурса:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Скачивание ресурса
app.post('/api/resources/:id/download', requireAuth, (req, res) => {
    try {
        const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(req.params.id);
        if (!resource) {
            return res.status(404).json({ error: 'Ресурс не найден' });
        }

        // Увеличиваем счётчик загрузок
        db.prepare('UPDATE resources SET downloads = downloads + 1 WHERE id = ?').run(req.params.id);

        // Записываем загрузку
        const downloadId = uuidv4();
        db.prepare('INSERT INTO downloads (id, user_id, resource_id) VALUES (?, ?, ?)').run(
            downloadId,
            req.session.userId,
            req.params.id
        );

        res.json({
            message: 'Загрузка началась',
            download_url: `/uploads/resources/${resource.file_name}`
        });
    } catch (error) {
        console.error('Ошибка скачивания:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Лайк ресурса
app.post('/api/resources/:id/like', requireAuth, (req, res) => {
    try {
        const likeId = uuidv4();
        
        // Пробуем добавить лайк
        try {
            db.prepare('INSERT INTO likes (id, user_id, resource_id) VALUES (?, ?, ?)').run(
                likeId,
                req.session.userId,
                req.params.id
            );
            db.prepare('UPDATE resources SET likes = likes + 1 WHERE id = ?').run(req.params.id);
            res.json({ message: 'Лайк добавлен', liked: true });
        } catch {
            // Лайк уже существует, удаляем
            db.prepare('DELETE FROM likes WHERE user_id = ? AND resource_id = ?').run(
                req.session.userId,
                req.params.id
            );
            db.prepare('UPDATE resources SET likes = likes - 1 WHERE id = ?').run(req.params.id);
            res.json({ message: 'Лайк удалён', liked: false });
        }
    } catch (error) {
        console.error('Ошибка лайка:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// ============================================
// Админ-панель API
// ============================================

// Получение всех ресурсов (включая ожидающие)
app.get('/api/admin/resources', requireAdmin, (req, res) => {
    try {
        const { status } = req.query;
        let query = `
            SELECT r.*, u.username as author_name
            FROM resources r
            JOIN users u ON r.author_id = u.id
        `;
        const params = [];

        if (status) {
            query += ' WHERE r.status = ?';
            params.push(status);
        }

        query += ' ORDER BY r.created_at DESC';

        const resources = db.prepare(query).all(...params);
        res.json({
            resources: resources.map(r => ({
                ...r,
                file_url: `/uploads/resources/${r.file_name}`
            }))
        });
    } catch (error) {
        console.error('Ошибка получения ресурсов админом:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Одобрение ресурса
app.patch('/api/admin/resources/:id/approve', requireAdmin, (req, res) => {
    try {
        db.prepare("UPDATE resources SET status = 'approved' WHERE id = ?").run(req.params.id);
        res.json({ message: 'Ресурс одобрен' });
    } catch (error) {
        console.error('Ошибка одобрения:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Отклонение ресурса
app.patch('/api/admin/resources/:id/reject', requireAdmin, (req, res) => {
    try {
        const { reason } = req.body;
        db.prepare("UPDATE resources SET status = 'rejected' WHERE id = ?").run(req.params.id);
        res.json({ message: 'Ресурс отклонён', reason });
    } catch (error) {
        console.error('Ошибка отклонения:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Удаление ресурса
app.delete('/api/admin/resources/:id', requireAdmin, (req, res) => {
    try {
        const resource = db.prepare('SELECT * FROM resources WHERE id = ?').get(req.params.id);
        if (!resource) {
            return res.status(404).json({ error: 'Ресурс не найден' });
        }

        // Удаляем файл
        const filePath = path.join(uploadsDir, 'resources', resource.file_name);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // Удаляем превью
        if (resource.preview_image) {
            const previewPath = path.join(uploadsDir, 'resources', resource.preview_image);
            if (fs.existsSync(previewPath)) {
                fs.unlinkSync(previewPath);
            }
        }

        // Удаляем из БД
        db.prepare('DELETE FROM resources WHERE id = ?').run(req.params.id);
        db.prepare('DELETE FROM downloads WHERE resource_id = ?').run(req.params.id);
        db.prepare('DELETE FROM likes WHERE resource_id = ?').run(req.params.id);

        res.json({ message: 'Ресурс удалён' });
    } catch (error) {
        console.error('Ошибка удаления:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Получение всех пользователей
app.get('/api/admin/users', requireAdmin, (req, res) => {
    try {
        const users = db.prepare('SELECT id, username, email, role, created_at FROM users ORDER BY created_at DESC').all();
        res.json({ users });
    } catch (error) {
        console.error('Ошибка получения пользователей:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Изменение роли пользователя
app.patch('/api/admin/users/:id/role', requireAdmin, (req, res) => {
    try {
        const { role } = req.body;
        const validRoles = ['user', 'moderator', 'admin'];
        if (!validRoles.includes(role)) {
            return res.status(400).json({ error: 'Недопустимая роль' });
        }

        db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, req.params.id);
        res.json({ message: 'Роль изменена' });
    } catch (error) {
        console.error('Ошибка изменения роли:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// Статистика для админ-панели
app.get('/api/admin/stats', requireAdmin, (req, res) => {
    try {
        const totalUsers = db.prepare('SELECT COUNT(*) as count FROM users').get().count;
        const totalResources = db.prepare('SELECT COUNT(*) as count FROM resources').get().count;
        const pendingResources = db.prepare("SELECT COUNT(*) as count FROM resources WHERE status = 'pending'").get().count;
        const totalDownloads = db.prepare('SELECT COUNT(*) as count FROM downloads').get().count;

        res.json({
            stats: {
                totalUsers,
                totalResources,
                pendingResources,
                totalDownloads
            }
        });
    } catch (error) {
        console.error('Ошибка получения статистики:', error);
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// ============================================
// API внешних источников (парсинг)
// ============================================

// Поиск по всем источникам
app.get('/api/external/search', async (req, res) => {
    try {
        const { query = '', category = 'mods', limit = 20, source = 'all' } = req.query;
        
        let results = { modrinth: [], curseforge: [] };

        if (source === 'all' || source === 'modrinth') {
            results.modrinth = await modrinthParser.searchMods(query, parseInt(limit), category);
        }

        if (source === 'all' || source === 'curseforge') {
            results.curseforge = await curseforgeParser.searchMods(query, parseInt(limit), category);
        }

        // Объединяем результаты
        const allResults = [...results.modrinth, ...results.curseforge]
            .sort((a, b) => (b.downloads || 0) - (a.downloads || 0));

        res.json({
            results: allResults,
            sources: results,
            count: allResults.length
        });
    } catch (error) {
        console.error('External search error:', error);
        res.status(500).json({ error: 'Ошибка поиска во внешних источниках' });
    }
});

// Популярные проекты
app.get('/api/external/popular', async (req, res) => {
    try {
        const { category = 'mods', limit = 20, source = 'all' } = req.query;
        
        let results = { modrinth: [], curseforge: [] };

        if (source === 'all' || source === 'modrinth') {
            results.modrinth = await modrinthParser.getPopular(category, parseInt(limit));
        }

        if (source === 'all' || source === 'curseforge') {
            results.curseforge = await curseforgeParser.getPopular(category, parseInt(limit));
        }

        const allResults = [...results.modrinth, ...results.curseforge]
            .sort((a, b) => (b.downloads || 0) - (a.downloads || 0))
            .slice(0, parseInt(limit));

        res.json({
            results: allResults,
            sources: results
        });
    } catch (error) {
        console.error('External popular error:', error);
        res.status(500).json({ error: 'Ошибка получения популярных' });
    }
});

// Новые проекты
app.get('/api/external/new', async (req, res) => {
    try {
        const { category = 'mods', limit = 20, source = 'all' } = req.query;
        
        let results = { modrinth: [], curseforge: [] };

        if (source === 'all' || source === 'modrinth') {
            results.modrinth = await modrinthParser.getNew(category, parseInt(limit));
        }

        if (source === 'all' || source === 'curseforge') {
            results.curseforge = await curseforgeParser.getNew(category, parseInt(limit));
        }

        const allResults = [...results.modrinth, ...results.curseforge];

        res.json({
            results: allResults,
            sources: results
        });
    } catch (error) {
        console.error('External new error:', error);
        res.status(500).json({ error: 'Ошибка получения новых' });
    }
});

// Детали проекта
app.get('/api/external/project/:source/:id', async (req, res) => {
    try {
        const { source, id } = req.params;
        
        let project = null;

        if (source === 'modrinth') {
            project = await modrinthParser.getProject(id);
            if (project) {
                project.versions = await modrinthParser.getVersions(id, 5);
            }
        } else if (source === 'curseforge') {
            project = await curseforgeParser.getMod(id);
            if (project) {
                project.files = await curseforgeParser.getFiles(id, 5);
            }
        }

        if (!project) {
            return res.status(404).json({ error: 'Проект не найден' });
        }

        res.json(project);
    } catch (error) {
        console.error('External project error:', error);
        res.status(500).json({ error: 'Ошибка получения проекта' });
    }
});

// Очистка кэша
app.post('/api/external/cache/clear', (req, res) => {
    modrinthParser.clearCache();
    curseforgeParser.clearCache();
    res.json({ message: 'Кэш очищен' });
});

// Статус API
app.get('/api/external/status', (req, res) => {
    res.json({
        modrinth: {
            available: true,
            requiresKey: false
        },
        curseforge: {
            available: true,
            requiresKey: true,
            keyConfigured: !!process.env.CURSEFORGE_API_KEY
        }
    });
});

// Скачивание файла через прокси (для импорта)
const http = require('http');
app.get('/api/external/download', async (req, res) => {
    try {
        const url = req.query.url;
        if (!url) {
            return res.status(400).json({ error: 'URL обязателен' });
        }

        // Проверка авторизации
        if (!req.session.userId) {
            return res.status(401).json({ error: 'Требуется авторизация' });
        }

        const filename = `imported_${Date.now()}_${path.basename(url)}`;
        const filePath = path.join(resourcesDir, filename);

        // Скачиваем файл
        const file = fs.createWriteStream(filePath);
        
        await new Promise((resolve, reject) => {
            const protocol = url.startsWith('https') ? https : http;
            protocol.get(url, (response) => {
                if (response.statusCode === 302 || response.statusCode === 301) {
                    // Перенаправление
                    const redirectUrl = response.headers.location;
                    const redirectProtocol = redirectUrl.startsWith('https') ? https : http;
                    redirectProtocol.get(redirectUrl, (redirectResponse) => {
                        redirectResponse.pipe(file);
                        file.on('finish', () => {
                            file.close();
                            resolve();
                        });
                    }).on('error', reject);
                } else {
                    response.pipe(file);
                    file.on('finish', () => {
                        file.close();
                        resolve();
                    });
                }
            }).on('error', reject);
        });

        res.json({
            success: true,
            filename: filename,
            path: filePath
        });
    } catch (error) {
        console.error('Download error:', error.message);
        res.status(500).json({ 
            success: false, 
            error: 'Ошибка загрузки файла: ' + error.message 
        });
    }
});

// ============================================
// Запуск сервера
// ============================================
app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════╗
║     MineVault Server запущен!                 ║
║     Порт: ${PORT}                                ║
║     URL: http://localhost:${PORT}                ║
║                                                 ║
║     Внешние API:                                ║
║     - Modrinth: ✓ (открытый)                   ║
║     - CurseForge: ${process.env.CURSEFORGE_API_KEY ? '✓' : '✗'} (требуется ключ)     ║
╚═══════════════════════════════════════════════╝
    `);
});
