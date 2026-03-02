/**
 * Скрипт для быстрого создания администратора
 * Запустите: node create-admin-quick.js
 */

const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const db = new Database(path.join(__dirname, 'minevault.db'));

const username = 'admin';
const email = 'admin@minevault.com';
const password = 'admin123';

console.log('\n╔═══════════════════════════════════════════════╗');
console.log('║  MineVault — Создание администратора          ║');
console.log('╚═══════════════════════════════════════════════╝\n');

try {
    // Проверка существования пользователя
    const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
    if (existing) {
        console.log('\n⚠️  Администратор уже существует!\n');
        console.log('   Логин: admin');
        console.log('   Пароль: admin123\n');
        db.close();
        process.exit(0);
    }

    // Хэширование пароля
    const salt = bcrypt.genSaltSync(10);
    const hashedPassword = bcrypt.hashSync(password, salt);

    // Создание пользователя
    const userId = uuidv4();
    
    db.prepare(`
        INSERT INTO users (id, username, email, password, role)
        VALUES (?, ?, ?, ?, 'admin')
    `).run(userId, username, email, hashedPassword);

    console.log('\n✅ Администратор успешно создан!\n');
    console.log('   ╔════════════════════════════════════════╗');
    console.log('   ║  Логин:     admin                      ║');
    console.log('   ║  Пароль:    admin123                   ║');
    console.log('   ║  Роль:      admin                      ║');
    console.log('   ╚════════════════════════════════════════╝\n');
    console.log('   URL админ-панели: http://localhost:3000/admin.html\n');
    console.log('   ⚠️  Измените пароль после первого входа!\n');

    db.close();
} catch (error) {
    console.error('\n❌ Ошибка:', error.message);
    db.close();
    process.exit(1);
}
