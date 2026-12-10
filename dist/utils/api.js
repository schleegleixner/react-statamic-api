var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import axios from 'axios';
import https from 'https';
import { redactSecrets, safeEqual } from './secret';
export function checkSecret(secret) {
    const api_secret = process.env.API_SECRET;
    if (!api_secret) {
        return false;
    }
    return safeEqual(secret, api_secret);
}
export function getCMSEndpoint(url = '') {
    const endpoint = process.env.SSD_API + url;
    return endpoint.replace(/([^:]\/)\/+/g, '$1'); // remove double slashes
}
export function getCacheEndpoint(url = '') {
    const endpoint = process.env.NEXT_PUBLIC_URL + '/api/' + url;
    return endpoint.replace(/([^:]\/)\/+/g, '$1'); // remove double slashes
}
// Whether a URL points at the configured CMS. Credentials are only ever
// attached to these requests, never to third-party URLs.
// A CMS configured with http that redirects to https hands out https URLs
// in its lists (file and data URLs): same host, so they count as well. The
// other direction (https configured, http URL) would leak the password.
function isCMSUrl(endpoint) {
    try {
        if (!process.env.SSD_API) {
            return false;
        }
        const url = new URL(endpoint);
        const cms = new URL(process.env.SSD_API);
        return (url.origin === cms.origin ||
            (cms.protocol === 'http:' &&
                url.protocol === 'https:' &&
                url.hostname === cms.hostname &&
                !url.port &&
                !cms.port));
    }
    catch (_a) {
        return false;
    }
}
// Headers for a request to the given URL: the API password of the CMS
// (`API_PASSWORD` there), if one is configured.
export function getCMSHeaders(endpoint) {
    const password = process.env.CMS_API_PASSWORD;
    return password && isCMSUrl(endpoint) ? { 'X-API-Password': password } : {};
}
let insecure_tls_warned = false;
// Certificates are verified unless CMS_INSECURE_TLS=true, which is meant for
// local setups with self-signed certificates only.
function getHttpsAgent() {
    if (process.env.CMS_INSECURE_TLS !== 'true') {
        return undefined;
    }
    if (!insecure_tls_warned) {
        insecure_tls_warned = true;
        // eslint-disable-next-line no-console
        console.warn('⚠️ CMS_INSECURE_TLS=true: TLS certificates of the CMS are not verified.');
    }
    return new https.Agent({ rejectUnauthorized: false });
}
export function fetchJSON(endpoint, options) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c, _d;
        const timeout = Number(process.env.NEXT_PUBLIC_API_TIMEOUT) || 5000;
        const url = endpoint.replace(/([^:]\/)\/+/g, '$1');
        try {
            const response = yield axios.get(url, {
                timeout,
                httpsAgent: getHttpsAgent(),
                headers: getCMSHeaders(url),
            });
            if (((_a = response === null || response === void 0 ? void 0 : response.data) === null || _a === void 0 ? void 0 : _a.result) === 'success' || (response === null || response === void 0 ? void 0 : response.status) === 200) {
                return (_c = (_b = response === null || response === void 0 ? void 0 : response.data) === null || _b === void 0 ? void 0 : _b.payload) !== null && _c !== void 0 ? _c : response === null || response === void 0 ? void 0 : response.data;
            }
            return null;
        }
        catch (error) {
            if ((options === null || options === void 0 ? void 0 : options.silentNotFound) &&
                axios.isAxiosError(error) &&
                ((_d = error.response) === null || _d === void 0 ? void 0 : _d.status) === 404) {
                return null;
            }
            // message only: the full error object carries the request headers
            // eslint-disable-next-line no-console
            console.error('fetchJSON error:', redactSecrets(url), redactSecrets(error instanceof Error ? error.message : String(error)));
            return null;
        }
    });
}
export function fetchFile(endpoint) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const response = yield fetch(endpoint, {
                headers: getCMSHeaders(endpoint),
                next: { tags: ['cached_files'] },
            });
            if (response.status !== 200) {
                return null;
            }
            const array_buffer = yield response.arrayBuffer();
            return Buffer.from(array_buffer);
        }
        catch (error) {
            // eslint-disable-next-line no-console
            console.error('fetchFile error:', error);
            return null;
        }
    });
}
