/**
 * Скрипт для создания первого администратора
 * Запустите: node create-admin.js
 */

const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');
const readline = require('readline');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const db = new Database(path.join(__dirname, 'minevault.db'));

console.log('\n╔═══════════════════════════════════════════════╗');
console.log('║  MineVault — Создание администратора          ║');
console.log('╚═══════════════════════════════════════════════╝\n');

rl.question('Введите имя пользователя: ', (username) => {
    rl.question('Введите email: ', (email) => {
        rl.question('Введите пароль: ', async (password) => {
            try {
                // Проверка существования пользователя
                const existing = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?').get(username, email);
                if (existing) {
                    console.log('\n❌ Пользователь с таким именем или email уже существует!\n');
                    db.close();
                    rl.close();
                    return;
                }

                // Хэширование пароля
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(password, salt);

                // Создание пользователя
                const { v4: uuidv4 } = require('uuid');
                const userId = uuidv4();
                
                db.prepare(`
                    INSERT INTO users (id, username, email, password, role)
                    VALUES (?, ?, ?, ?, 'admin')
                `).run(userId, username, email, hashedPassword);

                console.log('\n✅ Администратор успешно создан!\n');
                console.log(`   Имя пользователя: ${username}`);
                console.log(`   Email: ${email}`);
                console.log(`   Роль: admin\n`);
                console.log('Теперь вы можете войти в админ-панель: http://localhost:3000/admin.html\n');

                db.close();
                rl.close();
            } catch (error) {
                console.error('\n❌ Ошибка:', error.message);
                db.close();
                rl.close();
            }
        });
    });
});
