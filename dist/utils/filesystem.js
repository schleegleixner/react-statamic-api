var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import fs from 'fs';
import path from 'path';
const cache_folder = 'cache';
const default_site_id = 'default';
// folders below the cache root that are internal and never a site
const reserved_site_ids = ['versions', 'logs'];
const temporary_prefix = 'temp-';
// A single path segment taken from a request: no separators, no traversal.
export function isSafeSegment(value) {
    return (typeof value === 'string' &&
        value !== '' &&
        value.length <= 255 &&
        value !== '.' &&
        value !== '..' &&
        !/[/\\\0]/.test(value));
}
// Site id taken from a request: a plain name that is no internal folder.
export function isSafeSiteId(value) {
    return (isSafeSegment(value) &&
        /^[\w-]+$/.test(value) &&
        !reserved_site_ids.includes(value) &&
        !value.startsWith(temporary_prefix));
}
// Second line of defense: the built path must stay below the given cache
// folder. Compared lexically on purpose, site folders are symlinks.
export function isInsideCache(file_path, ...folder) {
    const root = path.resolve(process.cwd(), cache_folder, ...folder.filter(isSafeSegment));
    const target = path.resolve(file_path);
    return target.startsWith(root + path.sep);
}
export function getCacheRootPath(site_id) {
    return [process.cwd(), cache_folder, site_id].filter(Boolean).join('/');
}
export function ensureCacheFolder(site_id = 'default') {
    const cache_path = getCacheRootPath(site_id);
    if (!fs.existsSync(cache_path)) {
        fs.mkdirSync(cache_path, { recursive: true });
    }
    return cache_path;
}
function getVersionsPath(site_id) {
    return [process.cwd(), cache_folder, 'versions', site_id].join('/');
}
function supportsSymlinks() {
    const cache_path = [process.cwd(), cache_folder].join('/');
    const test_link = `${cache_path}/.symlink_test`;
    try {
        if (!fs.existsSync(cache_path)) {
            fs.mkdirSync(cache_path, { recursive: true });
        }
        fs.symlinkSync('.', test_link);
        fs.unlinkSync(test_link);
        return true;
    }
    catch (_a) {
        return false;
    }
}
export function removePath(target) {
    try {
        const stats = fs.lstatSync(target);
        if (stats.isSymbolicLink()) {
            fs.unlinkSync(target);
        }
        else {
            fs.rmSync(target, { recursive: true, force: true });
        }
    }
    catch (_a) {
        // path doesn't exist, nothing to remove
    }
}
function cleanupOldVersions(site_id, keep = 10) {
    const versions_path = getVersionsPath(site_id);
    if (!fs.existsSync(versions_path)) {
        return;
    }
    const entries = fs.readdirSync(versions_path).sort();
    if (entries.length <= keep) {
        return;
    }
    const to_remove = entries.slice(0, entries.length - keep);
    for (const entry of to_remove) {
        fs.rmSync(`${versions_path}/${entry}`, { recursive: true, force: true });
    }
}
export function moveTemporaryFolder(temporary_folder, site_id) {
    return __awaiter(this, void 0, void 0, function* () {
        const temp_path = getCacheRootPath(temporary_folder);
        const site_path = getCacheRootPath(site_id);
        try {
            if (supportsSymlinks()) {
                const versions_path = getVersionsPath(site_id);
                const now = Math.floor(Date.now() / 1000);
                // never reuse a folder: the live link may still point at it
                let timestamp = `${now}`;
                for (let i = 1; fs.existsSync(`${versions_path}/${timestamp}`); i++) {
                    timestamp = `${now}-${i}`;
                }
                const version_path = `${versions_path}/${timestamp}`;
                fs.mkdirSync(versions_path, { recursive: true });
                try {
                    // same filesystem: the temp folder becomes the version in one step
                    fs.renameSync(temp_path, version_path);
                }
                catch (_a) {
                    fs.cpSync(temp_path, version_path, { recursive: true, force: true });
                    fs.rmSync(temp_path, { recursive: true, force: true });
                }
                // Swap the link atomically: create it next to the live one and rename
                // it over, so the site never disappears for concurrent readers.
                const relative_target = `versions/${site_id}/${timestamp}`;
                const pending_link = `${site_path}.next`;
                removePath(pending_link);
                fs.symlinkSync(relative_target, pending_link);
                // a real folder (from a time before versions) can't be replaced by rename
                if (fs.existsSync(site_path) &&
                    !fs.lstatSync(site_path).isSymbolicLink()) {
                    removePath(site_path);
                }
                fs.renameSync(pending_link, site_path);
                // keep only the last 10 versions
                cleanupOldVersions(site_id, 10);
                console.log(`💀 Moved cache to version '${timestamp}' for site '${site_id}' (symlinked)`);
                return true;
            }
            // fallback: direct move (no symlink support)
            if (fs.existsSync(site_path)) {
                fs.rmSync(site_path, { recursive: true, force: true });
            }
            fs.mkdirSync(site_path, { recursive: true });
            fs.cpSync(temp_path, site_path, { recursive: true, force: true });
            fs.rmSync(temp_path, { recursive: true, force: true });
            console.log(`💀 Moved and overwrote cache folder for site '${site_id}'`);
            return true;
        }
        catch (error) {
            console.error(`☠️  Failed to move folder '${temporary_folder}' → '${site_id}':`, error);
            return false;
        }
    });
}
export function getCachePath(site_id = null, content_type = 'content', folder = false, filename = false) {
    if (site_id === false) {
        site_id = null;
    }
    return [
        getCacheRootPath(site_id !== null && site_id !== void 0 ? site_id : default_site_id),
        content_type,
        folder,
        filename,
    ]
        .filter(Boolean)
        .join('/');
}
export function getCachedFilePath(site_id = 'default', content_type = 'content', folder = false, id) {
    return getCachePath(site_id, content_type, id ? folder : false, `${id || folder || 'default'}.json`);
}
export function findDataFile(filename = false, site_id = null) {
    const folders = ['data', 'source'];
    // check if file exists in any of the paths
    for (const folder of folders) {
        const full_path = getCachePath(site_id, folder, filename);
        if (fs.existsSync(full_path)) {
            return full_path;
        }
    }
    return false;
}
