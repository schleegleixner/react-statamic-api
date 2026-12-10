var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { readApiCacheFile, writeApiCache, writeBuffer, writeContentCache, } from '../lib/cache';
import { fetchFile, fetchJSON, getCMSEndpoint } from '../utils/api';
import path from 'path';
import { moveTemporaryFolder, getCachePath, getCachedFilePath, removePath, } from '../utils/filesystem';
import { getTimeline } from '../utils/sources';
import pLimit from 'p-limit';
import { getFileContent } from '../response/responseContent';
import { fileNameFromPath, needsTransfer, prepareTemporaryFolder, pruneOrphans, readSourceData, sourceDataPath, writeRelease, } from './incremental';
import { checkCmsApi } from './contract';
import { withLock } from './lock';
function buildFullUrl(url, site_id = 'default') {
    if (!url) {
        return null;
    }
    if (url.startsWith('http')) {
        return url;
    }
    return `/${site_id !== 'default' ? site_id : ''}/${url}`.replace(/\/+/g, '/');
}
export function fetchFromStatamic(sites_1) {
    return __awaiter(this, arguments, void 0, function* (sites, release = {}) {
        const results = [];
        const endpoint = getCMSEndpoint();
        // an incompatible CMS must not replace a working cache
        const incompatible = yield checkCmsApi();
        if (incompatible) {
            // eslint-disable-next-line no-console
            console.error(`❌ ${incompatible}`);
            return {
                message: incompatible,
                error: incompatible,
                endpoint,
                results: [{ name: 'step::contract', success: false, error: incompatible }],
                success: false,
            };
        }
        const rebuild_results = yield rebuildCache(sites, release);
        const rebuild_success = rebuild_results.every(result => result.success === true);
        results.push({
            name: 'step::rebuild',
            success: rebuild_success,
            payload: rebuild_results,
        });
        const overall_success = results.every(step => step.success);
        const message = overall_success
            ? `Success! Cache has been flushed and rebuilt.`
            : `Some steps failed. Check the results for more information.`;
        return { message, endpoint, results, success: overall_success };
    });
}
function fetchFromRemote(temporary_folder_1) {
    return __awaiter(this, arguments, void 0, function* (temporary_folder, site_id = 'default', content_type = 'content', collection_id, id, options) {
        const base_url = getCMSEndpoint();
        const parts = [content_type, collection_id, id].filter(Boolean);
        const endpoint = `${base_url}${parts.join('/')}?site_id=${site_id}`;
        const payload = yield fetchJSON(endpoint, {
            silentNotFound: options === null || options === void 0 ? void 0 : options.silentNotFound,
        });
        if (!payload) {
            return null;
        }
        yield writeContentCache(temporary_folder, content_type, collection_id !== null && collection_id !== void 0 ? collection_id : undefined, id !== null && id !== void 0 ? id : undefined, payload);
        return payload;
    });
}
// Fetch the list of available global handles from the /globals API endpoint.
// Used as a fallback when SET_GLOBAL is not configured via env.
function fetchGlobalHandles() {
    return __awaiter(this, arguments, void 0, function* (site_id = 'default') {
        const base_url = getCMSEndpoint();
        const endpoint = `${base_url}globals?site_id=${site_id}`;
        const payload = (yield fetchJSON(endpoint, { silentNotFound: true }));
        if (!Array.isArray(payload)) {
            return [];
        }
        return payload
            .map(entry => entry === null || entry === void 0 ? void 0 : entry.handle)
            .filter((handle) => typeof handle === 'string');
    });
}
function fetchContent(temporary_folder_1) {
    return __awaiter(this, arguments, void 0, function* (temporary_folder, site_id = 'default', collection_id, id) {
        const singular_id = collection_id.endsWith('s')
            ? collection_id.slice(0, -1)
            : collection_id;
        return yield fetchFromRemote(temporary_folder, site_id, 'content', singular_id, id);
    });
}
function createPopulatedCollection(temporary_folder_1, collection_id_1) {
    return __awaiter(this, arguments, void 0, function* (temporary_folder, collection_id, site_id = 'default') {
        const json_data = getFileContent(temporary_folder, 'collection', collection_id, false);
        const collection = json_data === null || json_data === void 0 ? void 0 : json_data.payload;
        // const collection = await getCollection(collection_id, temporary_folder)
        if (!collection) {
            // eslint-disable-next-line no-console
            console.warn(`⚠️ Collection not found: ${collection_id} (${temporary_folder})`, collection);
            return null;
        }
        // Statamic only returns the slug-based `url` for each entry; the parent
        // hierarchy is not pre-resolved. Walk the parent chain ourselves to build
        // the full nested path before populating entries.
        const resolved_path_by_id = new Map();
        if (collection_id === 'pages' && Array.isArray(collection)) {
            const pages_by_id = new Map(collection.map((p) => [p.id, p]));
            const resolvePath = (entry, visited) => {
                var _a, _b;
                if (!(entry === null || entry === void 0 ? void 0 : entry.url)) {
                    return '';
                }
                if (visited.has(entry.id)) {
                    return entry.url;
                }
                visited.add(entry.id);
                const segment = entry.url.replace(/^\/+|\/+$/g, '');
                const parent_entry = ((_a = entry.parent) === null || _a === void 0 ? void 0 : _a.id)
                    ? pages_by_id.get(entry.parent.id)
                    : null;
                if (!parent_entry) {
                    return segment ? `/${segment}` : '/';
                }
                const parent_path = (_b = resolved_path_by_id.get(parent_entry.id)) !== null && _b !== void 0 ? _b : resolvePath(parent_entry, visited);
                if (!segment) {
                    return parent_path;
                }
                return parent_path === '/' ? `/${segment}` : `${parent_path}/${segment}`;
            };
            for (const entry of collection) {
                if (entry === null || entry === void 0 ? void 0 : entry.id) {
                    resolved_path_by_id.set(entry.id, resolvePath(entry, new Set()));
                }
            }
        }
        yield Promise.all(collection.map((entry) => __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c, _d, _e, _f, _g;
            // url rewrites (add site_id in front)
            if (entry.url) {
                entry.site_id = site_id;
                const resolved_url = (_a = resolved_path_by_id.get(entry.id)) !== null && _a !== void 0 ? _a : entry.url;
                entry.full_url = buildFullUrl(resolved_url, site_id);
                if (entry.parent) {
                    const parent_resolved = (_b = resolved_path_by_id.get(entry.parent.id)) !== null && _b !== void 0 ? _b : entry.parent.url;
                    entry.parent.full_url = buildFullUrl(parent_resolved, site_id);
                }
            }
            // tiles
            if (entry.tile_id) {
                entry.content = yield ((_c = getFileContent(temporary_folder, 'content', 'tile', entry.tile_id)) === null || _c === void 0 ? void 0 : _c.payload);
            }
            // pages
            if (collection_id === 'pages') {
                entry.content = yield ((_d = getFileContent(temporary_folder, 'content', 'page', entry.slug)) === null || _d === void 0 ? void 0 : _d.payload);
            }
            // sources: the rows come from the CMS as they are
            if (collection_id === 'sources' && entry.file_name) {
                const content = (_f = (_e = readSourceData(temporary_folder, entry.file_name)) === null || _e === void 0 ? void 0 : _e.rows) !== null && _f !== void 0 ? _f : [];
                const timeline = getTimeline(content);
                entry.content = content;
                entry.timeline = timeline;
                entry.entry_count = (_g = timeline.length) !== null && _g !== void 0 ? _g : 0;
            }
        })));
        yield writeContentCache(temporary_folder, 'collection', `${collection_id}.populated`, false, collection);
        return collection;
    });
}
function createPopulatedNavigation(temporary_folder_1, handle_1) {
    return __awaiter(this, arguments, void 0, function* (temporary_folder, handle, site_id = 'default') {
        var _a, _b, _c;
        const json_data = getFileContent(temporary_folder, 'navigation', handle, false);
        const navigation = json_data === null || json_data === void 0 ? void 0 : json_data.payload;
        if (!navigation) {
            // eslint-disable-next-line no-console
            console.warn(`⚠️ Navigation not found: ${handle} (${temporary_folder})`);
            return null;
        }
        const pages_data = getFileContent(temporary_folder, 'collection', 'pages.populated', false);
        const pages = (_a = pages_data === null || pages_data === void 0 ? void 0 : pages_data.payload) !== null && _a !== void 0 ? _a : [];
        const pages_by_id = new Map(pages.map(p => [p.id, p]));
        const pages_by_slug = new Map(pages.map(p => [p.slug, p]));
        // `entry` is a page id, `slug` falls back when no entry is linked
        const mapItem = (item) => {
            var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r;
            const page = item.entry
                ? ((_a = pages_by_id.get(item.entry)) !== null && _a !== void 0 ? _a : pages_by_slug.get(item.entry))
                : item.slug
                    ? pages_by_slug.get(item.slug)
                    : undefined;
            const child_items = (_c = (_b = item.children) !== null && _b !== void 0 ? _b : item.items) !== null && _c !== void 0 ? _c : [];
            const is_external = (_e = (_d = item.url) === null || _d === void 0 ? void 0 : _d.startsWith('http')) !== null && _e !== void 0 ? _e : false;
            return {
                id: (_g = (_f = page === null || page === void 0 ? void 0 : page.id) !== null && _f !== void 0 ? _f : item.id) !== null && _g !== void 0 ? _g : null,
                slug: (_j = (_h = page === null || page === void 0 ? void 0 : page.slug) !== null && _h !== void 0 ? _h : item.slug) !== null && _j !== void 0 ? _j : null,
                title: (_l = (_k = item.title) !== null && _k !== void 0 ? _k : page === null || page === void 0 ? void 0 : page.title) !== null && _l !== void 0 ? _l : null,
                aria_label: (_p = (_o = (_m = item.aria_label) !== null && _m !== void 0 ? _m : item.title) !== null && _o !== void 0 ? _o : page === null || page === void 0 ? void 0 : page.title) !== null && _p !== void 0 ? _p : null,
                target: (_q = item.target) !== null && _q !== void 0 ? _q : (is_external ? '_blank' : '_self'),
                full_url: (_r = page === null || page === void 0 ? void 0 : page.full_url) !== null && _r !== void 0 ? _r : buildFullUrl(item.url, site_id),
                children: Array.isArray(child_items) ? child_items.map(mapItem) : [],
            };
        };
        const populated = {
            handle: (_b = navigation.handle) !== null && _b !== void 0 ? _b : handle,
            title: (_c = navigation.title) !== null && _c !== void 0 ? _c : null,
            items: Array.isArray(navigation.items) ? navigation.items.map(mapItem) : [],
        };
        yield writeContentCache(temporary_folder, 'navigation', `${handle}.populated`, false, populated);
        return populated;
    });
}
export function getAPI(api_1) {
    return __awaiter(this, arguments, void 0, function* (api, use_cache = true, lifetime = 6 * 60) {
        const file_name = api.replace(/\//g, '_');
        // an entry without a positive lifetime would never expire
        if (!Number.isFinite(lifetime) || lifetime <= 0) {
            lifetime = 6 * 60;
        }
        // Read the cache straight from disk (no self-HTTP roundtrip).
        const cached = use_cache ? readApiCacheFile(file_name) : null;
        // Fresh cache hit: serve immediately. Bare files (e.g. externally written
        // arrays) carry no expiry and are therefore always treated as fresh.
        if (cached && !cached.expired) {
            return cached.data;
        }
        // Cache missing or stale: try to (re)fetch from the CMS.
        const endpoint = `${getCMSEndpoint()}${api}`;
        const payload = yield fetchJSON(endpoint);
        if (payload !== null) {
            // save the data to the cache
            writeApiCache(file_name, payload, lifetime);
            return payload;
        }
        // Refetch failed (upstream error / offline / no CMS route for this key).
        // Serve stale cache if we have any — outdated data beats a hard 404.
        if (cached) {
            return cached.data;
        }
        return null;
    });
}
function downloadFile(temporary_folder, file_path, folder) {
    return __awaiter(this, void 0, void 0, function* () {
        // if endpoint has no http(s):// prefix, prepend the CMS endpoint
        const endpoint = file_path.startsWith('http')
            ? file_path
            : getCMSEndpoint(path.join(folder, file_path));
        const target = getCachePath(temporary_folder, folder, fileNameFromPath(file_path));
        // drop an outdated copy first: a failed download then leaves the file
        // missing, so the next incremental flush retries it
        removePath(target);
        const content = yield fetchFile(endpoint);
        if (!content) {
            return false;
        }
        return writeBuffer(target, content);
    });
}
// Store the rows the CMS built from a source file, together with their hash.
function downloadSourceData(temporary_folder, source) {
    return __awaiter(this, void 0, void 0, function* () {
        const target = sourceDataPath(temporary_folder, source.file_name);
        // see downloadFile: a failed transfer leaves the file missing
        removePath(target);
        const payload = yield fetchJSON(source.data_url);
        if (!Array.isArray(payload === null || payload === void 0 ? void 0 : payload.rows)) {
            return false;
        }
        return writeBuffer(target, Buffer.from(JSON.stringify({ hash: payload.hash, rows: payload.rows })));
    });
}
// rebuild the cache for all sites
export function rebuildCache(sites_1) {
    return __awaiter(this, arguments, void 0, function* (sites, release = {}) {
        // if no sites are defined, use a default site
        if (!sites || sites.length === 0) {
            return [];
        }
        // eslint-disable-next-line no-console
        console.log('🔄 Rebuilding cache for sites:', sites);
        const results = yield Promise.all(sites.map(site => 
        // rebuilds of one site share its temporary folder: run them in turn;
        // a CLI flush parallel to the server is not covered
        withLock(`rebuild:${site}`, () => __awaiter(this, void 0, void 0, function* () {
            var _a, _b, _c;
            const name = 'site::' + site;
            // one temporary folder per site, so parallel rebuilds can't mix
            const temporary_folder = `temp-${site}`;
            try {
                const mode = prepareTemporaryFolder(temporary_folder, site, release);
                // eslint-disable-next-line no-console
                console.log(`ℹ️ Rebuild mode for site ${site}: ${mode} (base: ${(_a = release.base) !== null && _a !== void 0 ? _a : '-'}, release: ${(_b = release.release) !== null && _b !== void 0 ? _b : '-'})`);
                const fetch_result = yield fetchForSite(temporary_folder, site, mode === 'incremental' ? release.changes : undefined);
                // check if any step failed
                if (fetch_result.every(result => result.success === true)) {
                    writeRelease(temporary_folder, release.release);
                    if (!(yield moveTemporaryFolder(temporary_folder, site))) {
                        return { name, success: false, mode, result: fetch_result };
                    }
                    return {
                        name,
                        success: true,
                        mode,
                        release: (_c = release.release) !== null && _c !== void 0 ? _c : null,
                        result: fetch_result,
                    };
                }
                return { name, success: false, mode, result: fetch_result };
            }
            catch (e) {
                // eslint-disable-next-line no-console
                console.error(`❌ Error fetching site: ${site}`, e);
                return { name, success: false, result: e };
            }
        }))));
        return results;
    });
}
// fetch all data for a specific site. With `changes` the temporary folder
// already holds a copy of the current cache: lists, pages, taxonomies,
// globals and navigation are refetched anyway, tiles and files only when
// changed or missing, and items that vanished from the lists are removed.
function fetchForSite(temporary_folder, site_id, changes) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        const collections = process.env.SET_COLLECTIONS
            ? process.env.SET_COLLECTIONS.split(',')
            : ['pages', 'sources', 'images', 'tiles'];
        const taxonomies = process.env.SET_TAXONOMIES
            ? process.env.SET_TAXONOMIES.split(',')
            : ['icons', 'action_fields', 'sdg_targets'];
        // Globals can be set via env (SET_GLOBAL). When the env is missing, fall
        // back to the /globals API endpoint, which returns the available handles.
        const global = process.env.SET_GLOBAL
            ? process.env.SET_GLOBAL.split(',')
            : yield fetchGlobalHandles(site_id);
        const data = {};
        const results = [];
        const limit = pLimit(10); // limit concurrent requests
        const collection_results = yield Promise.all(collections.map(c => fetchFromRemote(temporary_folder, site_id, 'collection', c)));
        collections.forEach((c, i) => {
            data[c] = collection_results[i];
            // a stale list copied from the cache must not pass as fresh
            if (changes) {
                results.push({ name: 'collection::' + c, success: !!data[c] });
            }
        });
        if (changes) {
            pruneOrphans(temporary_folder, data);
        }
        const tasks_content = [];
        const tasks_files = [];
        let navigation_handles = [];
        ((_a = data.tiles) !== null && _a !== void 0 ? _a : [])
            .filter((tile) => needsTransfer(changes, 'tiles', tile.tile_id, getCachedFilePath(temporary_folder, 'content', 'tile', tile.tile_id)))
            .forEach((tile) => tasks_content.push(limit(() => fetchContent(temporary_folder, site_id, 'tile', tile.tile_id).then(r => results.push({ name: 'tile::' + tile.tile_id, success: !!r })))));
        ((_b = data.pages) !== null && _b !== void 0 ? _b : []).forEach((page) => tasks_content.push(limit(() => fetchContent(temporary_folder, site_id, 'page', page.slug).then(r => results.push({ name: 'page::' + page.slug, success: !!r })))));
        taxonomies.forEach(t => tasks_content.push(limit(() => fetchFromRemote(temporary_folder, site_id, 'taxonomy', t).then(r => results.push({ name: 'taxonomy::' + t, success: !!r })))));
        global.forEach(g => tasks_content.push(limit(() => fetchFromRemote(temporary_folder, site_id, 'global', g).then(r => results.push({ name: 'global::' + g, success: !!r })))));
        tasks_content.push(limit(() => __awaiter(this, void 0, void 0, function* () {
            const list_payload = (yield fetchFromRemote(temporary_folder, site_id, 'navigation', undefined, undefined, { silentNotFound: true }));
            // navigation list is optional (silentNotFound); a missing list must not
            // fail the rebuild and block moveTemporaryFolder from running
            results.push({ name: 'navigation::list', success: true });
            navigation_handles = (list_payload !== null && list_payload !== void 0 ? list_payload : []).map(({ handle }) => handle);
            yield Promise.all(navigation_handles.map(handle => limit(() => fetchFromRemote(temporary_folder, site_id, 'navigation', handle, undefined, { silentNotFound: true }).then(r => results.push({ name: 'navigation::' + handle, success: !!r })))));
        })));
        // source files are only cached where a tile offers them as download
        const files = [
            { list: 'images', folder: 'images', key: 'images' },
            {
                list: 'sources',
                folder: 'source',
                key: 'sources',
                wanted: source => source.downloadable === true,
            },
        ];
        ((_c = data.sources) !== null && _c !== void 0 ? _c : [])
            .filter((source) => {
            var _a, _b, _c;
            return !changes ||
                changes.sources.includes(source.file_name) ||
                ((_b = (_a = readSourceData(temporary_folder, source.file_name)) === null || _a === void 0 ? void 0 : _a.hash) !== null && _b !== void 0 ? _b : null) !==
                    ((_c = source.data_hash) !== null && _c !== void 0 ? _c : null);
        })
            .forEach((source) => tasks_files.push(limit(() => downloadSourceData(temporary_folder, source).then(r => results.push({
            name: `source_data::${source.file_name}`,
            success: r === true,
        })))));
        files.forEach(({ list, folder, key, wanted }) => {
            var _a;
            return ((_a = data[list]) !== null && _a !== void 0 ? _a : [])
                .filter((file) => !wanted || wanted(file))
                .filter((file) => needsTransfer(changes, key, file.file_name, getCachePath(temporary_folder, folder, fileNameFromPath(file.url))))
                .forEach((file) => tasks_files.push(limit(() => downloadFile(temporary_folder, file.url, folder).then(r => results.push({
                name: `${key.slice(0, -1)}::${file.file_name}`,
                success: r === true,
            })))));
        });
        // eslint-disable-next-line no-console
        console.log(`ℹ️ Fetching content for site: ${site_id}, tasks: ${tasks_content.length}`);
        yield Promise.all(tasks_content);
        // eslint-disable-next-line no-console
        console.log(`ℹ️ Fetching files for site: ${site_id}, tasks: ${tasks_files.length}`);
        yield Promise.all(tasks_files);
        // eslint-disable-next-line no-console
        console.log(`ℹ️ Fetched ${results.length} items for site: ${site_id}`);
        for (const c of collections) {
            // eslint-disable-next-line no-console
            console.log(`ℹ️ Creating populated collection: ${c} (${site_id})`);
            const result = yield createPopulatedCollection(temporary_folder, c, site_id);
            results.push({
                name: 'populated_collection::' + c,
                success: result !== null,
            });
        }
        // eslint-disable-next-line no-console
        console.log(`ℹ️ Creating populated navigation: ${navigation_handles.length} (${site_id})`);
        for (const handle of navigation_handles) {
            // eslint-disable-next-line no-console
            console.log(`ℹ️ Creating populated navigation: ${handle} (${site_id})`);
            const result = yield createPopulatedNavigation(temporary_folder, handle, site_id);
            results.push({
                name: 'populated_navigation::' + handle,
                success: result !== null,
            });
        }
        return results;
    });
}
