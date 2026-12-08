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
import { getCachedFilePath, isInsideCache, isSafeSegment, isSafeSiteId, } from '../utils/filesystem';
import { isRequestAuthorized, unauthorized } from '../utils/auth';
// everything the cache holds as JSON; files (images, source) are not served here
const content_types = [
    'content',
    'collection',
    'taxonomy',
    'global',
    'navigation',
    'api',
    'data',
];
// `folder` and `id` are optional: booleans and '' mean "not set"
const isValidPart = (value) => typeof value === 'boolean' || value === '' || isSafeSegment(value);
const parseBooleanOrString = (value) => {
    if (value === null) {
        return '';
    }
    return value === 'true' ? true : value === 'false' ? false : value;
};
export default function responseContent(req) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        const { searchParams } = new URL(req.url);
        const site_id = searchParams.get('site_id') || req.headers.get('x-site-id') || 'default';
        const content_type = (_a = searchParams.get('content_type')) !== null && _a !== void 0 ? _a : 'content';
        const folder = parseBooleanOrString(searchParams.get('folder'));
        const id = parseBooleanOrString(searchParams.get('id'));
        const ignore_stale = searchParams.get('ignore_stale') === 'true';
        // request parameters end up in a file path: only plain names of known types
        if (!isSafeSiteId(site_id) ||
            !content_types.includes(content_type) ||
            !isValidPart(folder) ||
            !isValidPart(id) ||
            !isInsideCache(getCachedFilePath(site_id, content_type, folder, id), site_id, content_type)) {
            return new Response(null, { status: 404 });
        }
        if (!isRequestAuthorized(req, site_id)) {
            return unauthorized();
        }
        try {
            const json_data = getFileContent(site_id, content_type, folder, id);
            if (!json_data) {
                return new Response(null, { status: 404 });
            }
            if (!ignore_stale && json_data.expiry && Date.now() > (json_data === null || json_data === void 0 ? void 0 : json_data.expiry)) {
                return new Response(null, { status: 410 });
            }
            return new Response(JSON.stringify((_b = json_data.payload) !== null && _b !== void 0 ? _b : json_data), {
                status: 200,
            });
        }
        catch (_c) {
            return new Response(null, {
                status: 404,
            });
        }
    });
}
export function getFileContent(site_id, content_type, folder, id) {
    try {
        const cache_path = getCachedFilePath(site_id, content_type, folder, id);
        if (!fs.existsSync(cache_path)) {
            return false;
        }
        const cache_data = fs.readFileSync(cache_path, 'utf8');
        return JSON.parse(cache_data);
    }
    catch (_a) {
        return false;
    }
}
