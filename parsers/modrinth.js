/**
 * Modrinth API Parser
 * Официальный API: https://docs.modrinth.com/
 */

const axios = require('axios');

const MODRINTH_API = 'https://api.modrinth.com/v2';

// Кэширование результатов (5 минут)
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000;

/**
 * GET запрос к API
 */
async function apiRequest(path) {
    const url = `${MODRINTH_API}${path}`;
    const response = await axios.get(url, {
        headers: {
            'User-Agent': 'MineVault/1.0.0',
            'Accept': 'application/json'
        },
        timeout: 10000
    });
    return response.data;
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
 * Поиск модов на Modrinth
 */
async function searchMods(query = '', limit = 20, category = 'mods') {
    const cacheKey = `modrinth_search_${query}_${limit}_${category}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        let projectType = 'mod';
        if (category === 'shaders') projectType = 'shader';
        else if (category === 'texture-packs') projectType = 'resourcepack';
        else if (category === 'plugins') projectType = 'mod'; // Плагины на Modrinth это моды
        
        const path = `/search?query=${encodeURIComponent(query)}&limit=${limit}&filters=project_types%3D${projectType}&index=relevance`;
        const data = await apiRequest(path);

        const results = (data.hits || []).map(project => ({
            id: project.project_id || project.id,
            slug: project.slug,
            title: project.title,
            description: project.description,
            author: project.author,
            icon_url: project.icon_url,
            downloads: project.downloads,
            followers: project.follows,
            categories: project.categories,
            versions: project.versions,
            project_type: project.project_type,
            source: 'modrinth',
            url: `https://modrinth.com/${project.project_type}/${project.slug}`
        }));

        setCached(cacheKey, results);
        return results;
    } catch (error) {
        console.error('Modrinth search error:', error.message);
        return [];
    }
}

/**
 * Получение информации о проекте
 */
async function getProject(projectId) {
    const cacheKey = `modrinth_project_${projectId}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        const data = await apiRequest(`/project/${projectId}`);
        
        const result = {
            id: data.id,
            slug: data.slug,
            title: data.title,
            description: data.description,
            body: data.body,
            author: data.author,
            icon_url: data.icon_url,
            downloads: data.downloads,
            followers: data.follows,
            categories: data.categories,
            project_type: data.project_type,
            source_url: data.source_url,
            wiki_url: data.wiki_url,
            discord_url: data.discord_url,
            license: data.license,
            source: 'modrinth',
            url: `https://modrinth.com/${data.project_type}/${data.slug}`
        };

        setCached(cacheKey, result);
        return result;
    } catch (error) {
        console.error('Modrinth project error:', error.message);
        return null;
    }
}

/**
 * Получение версий проекта
 */
async function getVersions(projectId, limit = 10) {
    const cacheKey = `modrinth_versions_${projectId}_${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        const data = await apiRequest(`/project/${projectId}/version?limit=${limit}`);
        
        const versions = data.map(version => ({
            id: version.id,
            name: version.name,
            version_number: version.version_number,
            game_versions: version.game_versions,
            loaders: version.loaders,
            primary_file: version.files.find(f => f.primary) || version.files[0],
            download_url: version.files.find(f => f.primary)?.url || version.files[0]?.url,
            source: 'modrinth'
        }));

        setCached(cacheKey, versions);
        return versions;
    } catch (error) {
        console.error('Modrinth versions error:', error.message);
        return [];
    }
}

/**
 * Популярные проекты
 */
async function getPopular(category = 'mods', limit = 20) {
    const cacheKey = `modrinth_popular_${category}_${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        let projectType = 'mod';
        if (category === 'shaders') projectType = 'shader';
        else if (category === 'texture-packs') projectType = 'resourcepack';
        else if (category === 'plugins') projectType = 'mod';
        
        const path = `/search?query=&limit=${limit}&filters=project_types%3D${projectType}&index=downloads`;
        const data = await apiRequest(path);

        const results = (data.hits || []).map(project => ({
            id: project.project_id || project.id,
            slug: project.slug,
            title: project.title,
            description: project.description,
            icon_url: project.icon_url,
            downloads: project.downloads,
            followers: project.follows,
            categories: project.categories,
            project_type: project.project_type,
            source: 'modrinth',
            url: `https://modrinth.com/${project.project_type}/${project.slug}`
        }));

        setCached(cacheKey, results);
        return results;
    } catch (error) {
        console.error('Modrinth popular error:', error.message);
        return [];
    }
}

/**
 * Новые проекты
 */
async function getNew(category = 'mods', limit = 20) {
    const cacheKey = `modrinth_new_${category}_${limit}`;
    const cached = getCached(cacheKey);
    if (cached) return cached;

    try {
        let projectType = 'mod';
        if (category === 'shaders') projectType = 'shader';
        else if (category === 'texture-packs') projectType = 'resourcepack';
        else if (category === 'plugins') projectType = 'mod';
        
        const path = `/search?query=&limit=${limit}&filters=project_types%3D${projectType}&index=newest`;
        const data = await apiRequest(path);

        const results = (data.hits || []).map(project => ({
            id: project.project_id || project.id,
            slug: project.slug,
            title: project.title,
            description: project.description,
            icon_url: project.icon_url,
            date_created: project.date_created,
            categories: project.categories,
            project_type: project.project_type,
            source: 'modrinth',
            url: `https://modrinth.com/${project.project_type}/${project.slug}`
        }));

        setCached(cacheKey, results);
        return results;
    } catch (error) {
        console.error('Modrinth new error:', error.message);
        return [];
    }
}

module.exports = {
    searchMods,
    getProject,
    getVersions,
    getPopular,
    getNew,
    clearCache: () => cache.clear()
};
