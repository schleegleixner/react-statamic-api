var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { getAPI } from '../lib/cms';
import { isRequestAuthorized, unauthorized } from '../utils/auth';
// CMS route below the API base: path segments of plain names, optionally a
// simple query string. No traversal, no absolute URLs.
const route_pattern = /^[\w-]+(\/[\w-]+)*(\?[\w=&.,-]*)?$/;
const max_route_length = 200;
const max_lifetime = 7 * 24 * 60; // minutes
export default function responseLiveData(req) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a, _b;
        const { searchParams } = new URL(req.url);
        const route = searchParams.get('route');
        const requested_lifetime = parseInt((_a = searchParams.get('lifetime')) !== null && _a !== void 0 ? _a : '', 10);
        // without a usable lifetime fall back to the default of getAPI; passing
        // NaN or 0 on would store the entry without an expiry
        const lifetime = Number.isFinite(requested_lifetime) && requested_lifetime > 0
            ? Math.min(requested_lifetime, max_lifetime)
            : undefined;
        if (!route || route.length > max_route_length || !route_pattern.test(route)) {
            return new Response(null, {
                status: 404,
            });
        }
        // live data has no site: it is protected when the whole dashboard is
        if (!isRequestAuthorized(req)) {
            return unauthorized();
        }
        try {
            const data = yield getAPI(route, true, lifetime);
            if (data === null || data === '') {
                return new Response(null, {
                    status: 404,
                });
            }
            return new Response(JSON.stringify((_b = data.payload) !== null && _b !== void 0 ? _b : data), {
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
