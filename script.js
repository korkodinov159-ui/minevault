/**
 * MineVault — Интерактивность интерфейса
 */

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

// Обновление UI в зависимости от авторизации
function updateAuthUI() {
    if (!currentUser) return;
    
    // Скрываем кнопку входа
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

document.addEventListener('DOMContentLoaded', () => {
    // Проверка авторизации при загрузке
    checkAuth();
    
    // Загрузка ресурсов с сервера
    loadResources();
    
    // Плавная прокрутка для навигации
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            navLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });

    // Фильтры файлов
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            filterBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // Анимация фильтрации
            const cards = document.querySelectorAll('.file-card');
            cards.forEach((card, index) => {
                card.style.opacity = '0';
                card.style.transform = 'translateY(20px)';
                setTimeout(() => {
                    card.style.opacity = '1';
                    card.style.transform = 'translateY(0)';
                }, index * 50);
            });
        });
    });

    // Эффект наведения на карточки с параллаксом
    const cards = document.querySelectorAll('.file-card');
    cards.forEach(card => {
        card.addEventListener('mousemove', (e) => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            
            const centerX = rect.width / 2;
            const centerY = rect.height / 2;
            
            const rotateX = (y - centerY) / 20;
            const rotateY = (centerX - x) / 20;
            
            card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateY(-5px)`;
        });
        
        card.addEventListener('mouseleave', () => {
            card.style.transform = 'perspective(1000px) rotateX(0) rotateY(0) translateY(0)';
        });
    });

    // Анимация кнопки загрузки в hero
    const giantBtn = document.querySelector('.giant-download-btn');
    if (giantBtn) {
        giantBtn.addEventListener('click', () => {
            giantBtn.style.transform = 'scale(0.95)';
            setTimeout(() => {
                giantBtn.style.transform = 'scale(1)';
            }, 150);
            
            // Эффект волны
            const wave = document.createElement('div');
            wave.style.cssText = `
                position: absolute;
                inset: 0;
                border-radius: 50%;
                background: radial-gradient(circle, rgba(0, 255, 136, 0.4) 0%, transparent 70%);
                animation: waveExpand 0.6s ease-out forwards;
            `;
            giantBtn.appendChild(wave);
            
            setTimeout(() => wave.remove(), 600);
        });
    }

    // Добавляем keyframes для волны
    const style = document.createElement('style');
    style.textContent = `
        @keyframes waveExpand {
            from {
                transform: scale(0.5);
                opacity: 1;
            }
            to {
                transform: scale(1.5);
                opacity: 0;
            }
        }
    `;
    document.head.appendChild(style);

    // Интерактивность топа загрузок
    const topItems = document.querySelectorAll('.top-item');
    topItems.forEach((item, index) => {
        item.addEventListener('mouseenter', () => {
            topItems.forEach((i, idx) => {
                if (idx !== index) {
                    i.style.opacity = '0.5';
                }
            });
        });
        
        item.addEventListener('mouseleave', () => {
            topItems.forEach(i => {
                i.style.opacity = '1';
            });
        });
    });

    // Эффект печатания для заголовка
    const heroTitle = document.querySelector('.hero-title-line.highlight');
    if (heroTitle) {
        const text = heroTitle.textContent;
        heroTitle.textContent = '';
        let i = 0;
        
        const typeWriter = () => {
            if (i < text.length) {
                heroTitle.textContent += text.charAt(i);
                i++;
                setTimeout(typeWriter, 50);
            }
        };
        
        // Запускаем после небольшой задержки
        setTimeout(typeWriter, 500);
    }

    // Кнопки скачивания
    const downloadBtns = document.querySelectorAll('.btn-download, .btn-download-hero');
    downloadBtns.forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.preventDefault();
            
            const originalText = this.innerHTML;
            this.innerHTML = `
                <svg class="check-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                    <polyline points="20,6 9,17 4,12"/>
                </svg>
                Загружено!
            `;
            this.style.borderColor = 'var(--neon-green)';
            this.style.background = 'rgba(0, 255, 136, 0.2)';
            
            setTimeout(() => {
                this.innerHTML = originalText;
                this.style.borderColor = '';
                this.style.background = '';
            }, 2000);
        });
    });

    // Поиск
    const searchBtn = document.querySelector('.btn-search');
    if (searchBtn) {
        searchBtn.addEventListener('click', () => {
            // Создаём поисковую строку
            const searchContainer = document.createElement('div');
            searchContainer.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                right: 0;
                height: 100vh;
                background: rgba(0, 0, 0, 0.9);
                backdrop-filter: blur(10px);
                z-index: 2000;
                display: flex;
                align-items: center;
                justify-content: center;
                animation: fadeIn 0.3s ease;
            `;
            
            searchContainer.innerHTML = `
                <div style="width: 100%; max-width: 600px; padding: 20px;">
                    <div style="display: flex; gap: 10px;">
                        <input type="text" placeholder="Поиск модов, карт, текстур..." 
                            style="flex: 1; padding: 16px 20px; background: var(--bg-obsidian); 
                            border: 2px solid var(--neon-green); border-radius: 8px; 
                            font-size: 16px; color: var(--text-primary); outline: none;"
                            autofocus>
                        <button id="closeSearch" style="padding: 16px 24px; background: var(--bg-obsidian);
                            border: 1px solid rgba(255, 255, 255, 0.2); border-radius: 8px;
                            color: var(--text-primary); cursor: pointer; font-size: 20px;">✕</button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(searchContainer);
            
            const closeBtn = searchContainer.querySelector('#closeSearch');
            closeBtn.addEventListener('click', () => {
                searchContainer.style.animation = 'fadeOut 0.3s ease forwards';
                setTimeout(() => searchContainer.remove(), 300);
            });
            
            searchContainer.addEventListener('click', (e) => {
                if (e.target === searchContainer) {
                    searchContainer.style.animation = 'fadeOut 0.3s ease forwards';
                    setTimeout(() => searchContainer.remove(), 300);
                }
            });
        });
    }

    // Добавляем анимации fade
    const fadeStyles = document.createElement('style');
    fadeStyles.textContent = `
        @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
        }
        @keyframes fadeOut {
            from { opacity: 1; }
            to { opacity: 0; }
        }
    `;
    document.head.appendChild(fadeStyles);

    // Скролл хедера
    let lastScroll = 0;
    const header = document.querySelector('.header');
    
    window.addEventListener('scroll', () => {
        const currentScroll = window.pageYOffset;
        
        if (currentScroll > 100) {
            header.style.background = 'rgba(10, 10, 15, 0.98)';
            header.style.boxShadow = '0 4px 30px rgba(0, 255, 136, 0.1)';
        } else {
            header.style.background = 'rgba(10, 10, 15, 0.9)';
            header.style.boxShadow = 'none';
        }
        
        lastScroll = currentScroll;
    });

    // Анимация появления элементов при скролле
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    };
    
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = '1';
                entry.target.style.transform = 'translateY(0)';
                observer.unobserve(entry.target);
            }
        });
    }, observerOptions);
    
    // Наблюдаем за карточками
    cards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(30px)';
        card.style.transition = `opacity 0.5s ease ${index * 0.1}s, transform 0.5s ease ${index * 0.1}s`;
        observer.observe(card);
    });

    console.log('MineVault — интерфейс загружен ✨');
});

// Загрузка ресурсов с сервера
async function loadResources() {
    try {
        const response = await fetch('/api/resources?status=approved');
        const data = await response.json();
        
        if (data.resources && data.resources.length > 0) {
            // Заменяем статические карточки на динамические
            const grid = document.querySelector('.files-grid');
            if (grid) {
                grid.innerHTML = data.resources.map(resource => createResourceCard(resource)).join('');
                
                // Переназначаем обработчики после обновления DOM
                setupCardInteractions();
            }
        }
    } catch (error) {
        console.error('Ошибка загрузки ресурсов:', error);
    }
}

// Создание карточки ресурса
function createResourceCard(resource) {
    const categoryNames = {
        'mods': 'Мод',
        'maps': 'Карта',
        'texture-packs': 'Текстуры',
        'shaders': 'Шейдер',
        'plugins': 'Плагин',
        'other': 'Другое'
    };
    
    const iconClass = {
        'mods': 'glowing-pickaxe',
        'maps': 'glowing-map',
        'texture-packs': 'glowing-texture',
        'shaders': 'glowing-shader',
        'plugins': 'glowing-plugin',
        'other': 'glowing-mod'
    };
    
    return `
        <div class="file-card" data-category="${resource.category}" data-id="${resource.id}">
            <div class="card-preview">
                <div class="preview-glow"></div>
                <div class="preview-icon ${iconClass[resource.category] || 'glowing-mod'}">
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
                        <path d="M12 2L2 7l10 5 10-5-10-5z"/>
                        <path d="M2 17l10 5 10-5"/>
                        <path d="M2 12l10 5 10-5"/>
                    </svg>
                </div>
                <div class="card-badge">${categoryNames[resource.category] || 'Ресурс'}</div>
            </div>
            <div class="card-content">
                <h3 class="card-title">${escapeHtml(resource.title)}</h3>
                <p class="card-description">${escapeHtml(resource.description || 'Без описания')}</p>
                <div class="card-meta">
                    <span class="version-tag">${escapeHtml(resource.version || '1.20+')}</span>
                    <span class="card-author">by ${escapeHtml(resource.author_name)}</span>
                </div>
                <button class="btn-download" data-id="${resource.id}" data-url="${resource.file_url || ''}">
                    <svg class="diamond-icon" width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2L4 8l8 14 8-14L12 2z"/>
                    </svg>
                    Скачать
                </button>
            </div>
        </div>
    `;
}

// Экранирование HTML
function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Настройка взаимодействий для карточек
function setupCardInteractions() {
    // Обработчики кнопок скачивания
    document.querySelectorAll('.btn-download').forEach(btn => {
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            const resourceId = this.dataset.id;
            
            // Отправляем запрос на скачивание
            fetch(`/api/resources/${resourceId}/download`, { method: 'POST' })
                .then(res => res.json())
                .then(data => {
                    if (data.download_url) {
                        window.open(data.download_url, '_blank');
                    }
                })
                .catch(err => console.error('Ошибка скачивания:', err));
        });
    });
    
    // Обработчики фильтров
    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            const filter = this.textContent.toLowerCase();
            const categoryMap = {
                'все': '',
                'моды': 'mods',
                'карты': 'maps',
                'текстуры': 'texture-packs',
                'шейдеры': 'shaders',
                'плагины': 'plugins'
            };
            
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            
            const category = categoryMap[filter] || '';
            filterCards(category);
        });
    });
}

// Фильтрация карточек
function filterCards(category) {
    const cards = document.querySelectorAll('.file-card');
    
    cards.forEach(card => {
        const cardCategory = card.dataset.category;
        
        if (!category || cardCategory === category) {
            card.style.display = 'block';
            setTimeout(() => {
                card.style.opacity = '1';
                card.style.transform = 'translateY(0)';
            }, 10);
        } else {
            card.style.opacity = '0';
            card.style.transform = 'translateY(20px)';
            setTimeout(() => {
                card.style.display = 'none';
            }, 300);
        }
    });
}
