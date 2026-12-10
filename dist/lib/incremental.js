import fs from 'fs';
import path from 'path';
import { getCachePath, getCacheRootPath, removePath } from '../utils/filesystem';
const release_file = 'release.json';
function toString(value) {
    return typeof value === 'string' && value !== '' ? value : undefined;
}
function toList(value) {
    return Array.isArray(value)
        ? value.filter((item) => typeof item === 'string')
        : [];
}
// Read the release info from a flush request body. Anything malformed is
// dropped, which results in a full rebuild.
export function parseRelease(body) {
    const changes = body === null || body === void 0 ? void 0 : body.changes;
    const has_changes = changes !== null && typeof changes === 'object' && !Array.isArray(changes);
    return {
        base: toString(body === null || body === void 0 ? void 0 : body.base),
        release: toString(body === null || body === void 0 ? void 0 : body.release),
        changes: has_changes
            ? {
                tiles: toList(changes.tiles),
                sources: toList(changes.sources),
                images: toList(changes.images),
            }
            : undefined,
    };
}
// Release stamp of a site's cache. Caches written without a release (CLI,
// older CMS) carry no stamp: the folder's modification time stands in then.
// Returns null when the site has no cache at all.
export function readReleaseInfo(site_id) {
    var _a, _b;
    const root = getCacheRootPath(site_id);
    try {
        const json = JSON.parse(fs.readFileSync(`${root}/${release_file}`, 'utf8'));
        return {
            release: (_a = toString(json === null || json === void 0 ? void 0 : json.release)) !== null && _a !== void 0 ? _a : null,
            updated_at: (_b = toString(json === null || json === void 0 ? void 0 : json.updated_at)) !== null && _b !== void 0 ? _b : null,
        };
    }
    catch (_c) {
        try {
            return {
                release: null,
                updated_at: fs.statSync(root).mtime.toISOString(),
            };
        }
        catch (_d) {
            return null;
        }
    }
}
// Release id the cache of a site currently represents, or null when unknown.
export function readRelease(site_id) {
    var _a, _b;
    return (_b = (_a = readReleaseInfo(site_id)) === null || _a === void 0 ? void 0 : _a.release) !== null && _b !== void 0 ? _b : null;
}
// Stamp a cache folder with its release. Without a release the stamp is
// removed, so the next flush can't mistake the folder for a known base.
export function writeRelease(folder, release) {
    const file_path = `${getCacheRootPath(folder)}/${release_file}`;
    if (!release) {
        removePath(file_path);
        return;
    }
    fs.writeFileSync(file_path, JSON.stringify({ release, updated_at: new Date().toISOString() }));
}
// Set up a clean temporary folder for a site. The change list is only used
// when the live cache exists and is exactly the release the list was built
// against; then the cache is copied and patched. Otherwise start empty.
export function prepareTemporaryFolder(temporary_folder, site_id, release) {
    const temp_path = getCacheRootPath(temporary_folder);
    const site_path = getCacheRootPath(site_id);
    // leftovers of a failed run must never leak into the next cache
    removePath(temp_path);
    const is_incremental = !!release.changes &&
        !!release.base &&
        fs.existsSync(site_path) &&
        readRelease(site_id) === release.base;
    if (is_incremental) {
        fs.cpSync(site_path, temp_path, { recursive: true, dereference: true });
        return 'incremental';
    }
    fs.mkdirSync(temp_path, { recursive: true });
    return 'full';
}
// Rows the CMS delivers for a source, cached next to their hash.
const source_data_folder = 'source-data';
function sourceDataFileName(file_name) {
    return `${path.basename(file_name)}.json`;
}
export function sourceDataPath(site_id, file_name) {
    return getCachePath(site_id, source_data_folder, sourceDataFileName(file_name));
}
// Cached rows of a source, null when there are none.
export function readSourceData(site_id, file_name) {
    var _a;
    try {
        const json = JSON.parse(fs.readFileSync(sourceDataPath(site_id, file_name), 'utf8'));
        return Array.isArray(json === null || json === void 0 ? void 0 : json.rows)
            ? { hash: (_a = toString(json.hash)) !== null && _a !== void 0 ? _a : null, rows: json.rows }
            : null;
    }
    catch (_b) {
        return null;
    }
}
// File name a download is stored under (see downloadFile).
export function fileNameFromPath(file_path) {
    return file_path.startsWith('http') ? path.basename(file_path) : file_path;
}
// Whether an item has to be (re)transferred: listed as changed, or missing
// from the copied cache for whatever reason.
export function needsTransfer(changes, key, id, cached_path) {
    return !changes || changes[key].includes(id) || !fs.existsSync(cached_path);
}
function pruneFolder(folder_path, keep) {
    if (!fs.existsSync(folder_path)) {
        return;
    }
    const keep_set = new Set(keep);
    for (const entry of fs.readdirSync(folder_path, { withFileTypes: true })) {
        if (entry.isFile() && !keep_set.has(entry.name)) {
            fs.rmSync(path.join(folder_path, entry.name), { force: true });
        }
    }
}
// Remove cached items that are no longer part of the freshly fetched lists
// (deleted, unpublished or renamed). Lists that failed to load are skipped.
export function pruneOrphans(temporary_folder, data) {
    const prune = (list, content_type, folder, toFileName) => {
        if (!Array.isArray(list)) {
            return;
        }
        pruneFolder(getCachePath(temporary_folder, content_type, folder), list.map(toFileName).filter((name) => !!name));
    };
    prune(data.tiles, 'content', 'tile', tile => (tile === null || tile === void 0 ? void 0 : tile.tile_id) && `${tile.tile_id}.json`);
    prune(data.pages, 'content', 'page', page => (page === null || page === void 0 ? void 0 : page.slug) && `${page.slug}.json`);
    prune(data.images, 'images', false, image => (image === null || image === void 0 ? void 0 : image.url) && fileNameFromPath(image.url));
    // only files a tile offers as download are kept in the cache
    prune(data.sources, 'source', false, source => (source === null || source === void 0 ? void 0 : source.downloadable) && (source === null || source === void 0 ? void 0 : source.url) && fileNameFromPath(source.url));
    prune(data.sources, source_data_folder, false, source => (source === null || source === void 0 ? void 0 : source.file_name) && sourceDataFileName(source.file_name));
}
