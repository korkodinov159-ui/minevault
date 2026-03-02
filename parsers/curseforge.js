/**
 * CurseForge API Parser
 * Документация: https://docs.curseforge.com/
 * Требуется API Key: https://console.curseforge.com/
 */

const axios = require('axios');

const CURSEFORGE_API = 'https://api.curseforge.com/v1';

// API ключ
const API_KEY = process.env.CURSEFORGE_API_KEY || '';

// Кэширование результатов (10 минут)
const cache = new Map();
const CACHE_TTL = 10 * 60 * 1000;

/**
 * GET запрос к API
 */
async function apiRequest(path) {
    if (!API_KEY) {
        throw new Error('CurseForge API key не установлен');
    }
    
    const url = `${CURSEFORGE_API}${path}`;
    const response = await axios.get(url, {
        headers: {
            'X-Api-Key': API_KEY,
            'Accept': 'application/json',
            'User-Agent': 'MineVault/1.0.0'
        },
        timeout: 10000
    });
    
    if (response.data.data) {
        return response.data.data;
    } else {
        throw new Error(response.data.message || 'Ошибка API');
    }
}

/**
 * Проверка кэша
 */
function getCached(key) {
    const cached = cache.get(key);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        return cached.data;
    }
    cache.delete(key);
    return null;
}

/**
 * Сохранение в кэш
 */
function setCached(key, data) {
    cache.set(key, {
        data,
        timestamp: Date.now()
    });
}

/**
 * ID категорий для Minecraft
 */
const CATEGORY_IDS = {
    MODS: 6,
    MODPACKS: 4471,
    SHADERS: 4546,
    RESOURCE_PACKS: 12,
    WORLDS: 17,
    PLUGINS: 5
};

/**
 * Поиск модов на CurseForge
 */
async function searchMods(query = '', limit = 20, category = 'mods') {
    if (!API_KEY) {
        console.warn('CurseForge API key не установлен');
        return [];
    }

    const cacheKey = `curseforge_search_${query}_${limit}_${category}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        const categoryId = CATEGORY_IDS[category.toUpperCase().replace('-', '_')] || CATEGORY_IDS.MODS;
        const path = `/mods/search?gameId=432&classId=${categoryId}&searchFilter=${encodeURIComponent(query)}&pageSize=${limit}&sortField=2&sortOrder=desc`;
        
        const data = await apiRequest(path);

        const results = data.map(mod => ({
            id: mod.id,
            slug: mod.slug,
            title: mod.name,
            description: mod.summary,
            author: mod.authors?.[0]?.name || 'Unknown',
            icon_url: mod.logo?.thumbnailUrl,
            downloads: mod.downloadCount,
            followers: mod.favoriteCount,
            categories: mod.categories?.map(c => c.name) || [],
            game_versions: mod.latestFiles?.[0]?.gameVersions || [],
            project_type: category,
            source: 'curseforge',
            url: mod.links?.websiteUrl || `https://www.curseforge.com/minecraft/${category}/${mod.slug}`,
            file: mod.latestFiles?.[0] ? {
                id: mod.latestFiles[0].id,
                name: mod.latestFiles[0].displayName,
                version: mod.latestFiles[0].displayName,
                download_url: mod.latestFiles[0].downloadUrl,
                game_versions: mod.latestFiles[0].gameVersions
            } : null
        }));

        setCached(cacheKey, results);
        return results;
    } catch (error) {
        console.error('CurseForge search error:', error.message);
        return [];
    }
}

/**
 * Получение информации о моде
 */
async function getMod(modId) {
    if (!API_KEY) return null;

    const cacheKey = `curseforge_mod_${modId}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        const data = await apiRequest(`/mods/${modId}`);
        
        const result = {
            id: data.id,
            slug: data.slug,
            title: data.name,
            description: data.summary,
            body: data.body,
            author: data.authors?.[0]?.name || 'Unknown',
            icon_url: data.logo?.thumbnailUrl,
            screenshots: data.screenshots?.map(s => s.thumbnailUrl) || [],
            downloads: data.downloadCount,
            followers: data.favoriteCount,
            categories: data.categories?.map(c => c.name) || [],
            project_type: data.classId === CATEGORY_IDS.MODS ? 'mods' : 'other',
            source_url: data.sourceUrl,
            license: data.license?.name,
            source: 'curseforge',
            url: data.links?.websiteUrl
        };

        setCached(cacheKey, result);
        return result;
    } catch (error) {
        console.error('CurseForge mod error:', error.message);
        return null;
    }
}

/**
 * Получение файлов мода
 */
async function getFiles(modId, limit = 10) {
    if (!API_KEY) return [];

    const cacheKey = `curseforge_files_${modId}_${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        const data = await apiRequest(`/mods/${modId}/files?gameVersion=&pageSize=${limit}&index=1&sortField=4&sortOrder=desc`);
        
        const files = data.map(file => ({
            id: file.id,
            name: file.displayName,
            version: file.displayName,
            game_versions: file.gameVersions,
            download_url: file.downloadUrl,
            file_size: file.fileLength,
            source: 'curseforge'
        }));

        setCached(cacheKey, files);
        return files;
    } catch (error) {
        console.error('CurseForge files error:', error.message);
        return [];
    }
}

/**
 * Популярные моды
 */
async function getPopular(category = 'mods', limit = 20) {
    if (!API_KEY) return [];

    const cacheKey = `curseforge_popular_${category}_${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        const categoryId = CATEGORY_IDS[category.toUpperCase().replace('-', '_')] || CATEGORY_IDS.MODS;
        const path = `/mods/search?gameId=432&classId=${categoryId}&pageSize=${limit}&sortField=6&sortOrder=desc`;
        
        const data = await apiRequest(path);

        const results = data.map(mod => ({
            id: mod.id,
            slug: mod.slug,
            title: mod.name,
            description: mod.summary,
            icon_url: mod.logo?.thumbnailUrl,
            downloads: mod.downloadCount,
            followers: mod.favoriteCount,
            categories: mod.categories?.map(c => c.name) || [],
            project_type: category,
            source: 'curseforge',
            url: mod.links?.websiteUrl
        }));

        setCached(cacheKey, results);
        return results;
    } catch (error) {
        console.error('CurseForge popular error:', error.message);
        return [];
    }
}

/**
 * Новые моды
 */
async function getNew(category = 'mods', limit = 20) {
    if (!API_KEY) return [];

    const cacheKey = `curseforge_new_${category}_${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        const categoryId = CATEGORY_IDS[category.toUpperCase().replace('-', '_')] || CATEGORY_IDS.MODS;
        const path = `/mods/search?gameId=432&classId=${categoryId}&pageSize=${limit}&sortField=1&sortOrder=desc`;
        
        const data = await apiRequest(path);

        const results = data.map(mod => ({
            id: mod.id,
            slug: mod.slug,
            title: mod.name,
            description: mod.summary,
            icon_url: mod.logo?.thumbnailUrl,
            date_created: mod.dateCreated,
            categories: mod.categories?.map(c => c.name) || [],
            project_type: category,
            source: 'curseforge',
            url: mod.links?.websiteUrl
        }));

        setCached(cacheKey, results);
        return results;
    } catch (error) {
        console.error('CurseForge new error:', error.message);
        return [];
    }
}

module.exports = {
    searchMods,
    getMod,
    getFiles,
    getPopular,
    getNew,
    clearCache: () => cache.clear(),
    CATEGORY_IDS
};
