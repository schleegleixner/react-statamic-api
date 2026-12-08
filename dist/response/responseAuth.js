var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { NextResponse } from 'next/server';
import { auth_cookie, authCookieOptions, checkPassword, createAuthToken, } from '../utils/auth';
import { createRateLimit } from '../utils/rateLimit';
const window_ms = 60 * 1000;
// per client address, and overall in case the address is forged
const client_limit = createRateLimit(10, window_ms);
const global_limit = createRateLimit(100, window_ms);
export default function responseAuth(req) {
    return __awaiter(this, void 0, void 0, function* () {
        var _a;
        const client = ((_a = req.headers.get('x-forwarded-for')) === null || _a === void 0 ? void 0 : _a.split(',')[0].trim()) || 'unknown';
        if (client_limit.isBlocked(client) || global_limit.isBlocked('all')) {
            return NextResponse.json({ error: 'Too many attempts' }, { status: 429, headers: { 'Retry-After': String(window_ms / 1000) } });
        }
        const body = yield req.json().catch(() => null);
        const host = req.headers.get('host') || 'localhost:3000';
        const is_secure = !host.includes('localhost') && !host.includes('127.0.0.1');
        const is_iframe = req.headers.get('Sec-Fetch-Dest') === 'iframe';
        const is_insecure_iframe = is_iframe && !is_secure;
        if (!checkPassword(body === null || body === void 0 ? void 0 : body.password)) {
            client_limit.fail(client);
            global_limit.fail('all');
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        const response = NextResponse.json({
            success: true,
            skipCookie: is_insecure_iframe,
        });
        if (!is_insecure_iframe) {
            response.cookies.set(auth_cookie, createAuthToken(), authCookieOptions(is_secure));
        }
        return response;
    });
}
