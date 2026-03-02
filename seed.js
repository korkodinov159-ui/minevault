/**
 * Скрипт для создания администратора при первом запуске на Replit
 */

const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');

const dbPath = path.join(__dirname, 'minevault.db');
const db = new Database(dbPath);

console.log('🔧 Проверка наличия администратора...');

const existing = db.prepare('SELECT id FROM users WHERE role = ?').get('admin');

if (existing) {
    console.log('✅ Администратор уже существует');
} else {
    console.log('📝 Создание администратора...');
    
    const username = 'admin';
    const email = 'admin@minevault.com';
    const password = 'admin123';
    
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);
    const userId = uuidv4();
    
    db.prepare(`
        INSERT INTO users (id, username, email, password, role)
        VALUES (?, ?, ?, ?, 'admin')
    `).run(userId, username, email, hashedPassword);
    
    console.log('\n✅ Администратор создан!\n');
    console.log('┌─────────────────────────────────────┐');
    console.log('│  Логин:     admin                   │');
    console.log('│  Пароль:    admin123                │');
    console.log('│  Роль:      admin                   │');
    console.log('└─────────────────────────────────────┘');
    console.log('\n⚠️  Измените пароль после первого входа!\n');
}

db.close();
