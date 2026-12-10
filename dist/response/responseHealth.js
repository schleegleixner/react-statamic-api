var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { checkSecret } from '../utils/api';
import { getRequestSecret } from '../utils/secret';
import { isProtected } from '../utils/auth';
import { hmacSha256Hex } from '../utils/hmac';
import { readReleaseInfo } from '../lib/incremental';
import { version } from '../version';
import { API_LEVEL } from '../lib/contract';
const json = (body, status) => new Response(JSON.stringify(body), {
    status,
    headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
    },
});
// State of the app for the CMS: library version, cached release per site and
// which protections are configured. Requires the flush secret, since the
// answer describes the setup.
export default function responseHealth(req) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b, _c;
        if (!checkSecret(getRequestSecret(req))) {
            return json({ message: 'Unauthorized' }, 401);
        }
        const cms_api_password = process.env.CMS_API_PASSWORD;
        const sites = ((_b = (_a = process.env.SITE_IDS) === null || _a === void 0 ? void 0 : _a.split(',')) !== null && _b !== void 0 ? _b : ['default']).map(site_id => {
            var _a, _b;
            const info = readReleaseInfo(site_id);
            return {
                site_id,
                cached: info !== null,
                release: (_a = info === null || info === void 0 ? void 0 : info.release) !== null && _a !== void 0 ? _a : null,
                updated_at: (_b = info === null || info === void 0 ? void 0 : info.updated_at) !== null && _b !== void 0 ? _b : null,
                password_protected: isProtected(site_id),
            };
        });
        return json({
            status: sites.every(site => site.cached) ? 'ok' : 'degraded',
            version,
            // interface level towards the CMS, see lib/contract
            api: API_LEVEL,
            time: new Date().toISOString(),
            sites,
            config: {
                cms_api_password: !!cms_api_password,
                // lets the CMS check that both sides hold the same API password
                // without the password leaving the app
                cms_api_password_proof: cms_api_password
                    ? hmacSha256Hex((_c = process.env.API_SECRET) !== null && _c !== void 0 ? _c : '', cms_api_password)
                    : null,
                insecure_tls: process.env.CMS_INSECURE_TLS === 'true',
            },
        }, 200);
    });
}
