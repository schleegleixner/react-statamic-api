import { NextResponse } from 'next/server';
import { auth_cookie, authCookieOptions, checkPassword, createAuthToken, isAuthenticated, } from '../utils/auth';
export default function createProxy(config = {}) {
    var _a, _b;
    const valid_site_ids = ((_a = config.siteIds) === null || _a === void 0 ? void 0 : _a.slice()) || ((_b = process.env.SITE_IDS) === null || _b === void 0 ? void 0 : _b.split(',')) || [];
    const default_site_id = config.defaultSiteId ||
        process.env.DEFAULT_SITE_ID ||
        valid_site_ids[0] ||
        'default';
    const default_index = valid_site_ids.indexOf(default_site_id);
    if (default_index > -1) {
        valid_site_ids.splice(default_index, 1);
    }
    valid_site_ids.push('preview');
    return function proxy(request) {
        var _a, _b, _c;
        const { pathname, search } = request.nextUrl;
        const host = request.headers.get('host') || 'localhost:3000';
        const protocol = host.includes('localhost') ? 'http' : 'https';
        const is_secure = protocol === 'https';
        const is_iframe = request.headers.get('Sec-Fetch-Dest') === 'iframe';
        if (pathname.includes('.')) {
            return NextResponse.next();
        }
        const url = request.nextUrl.clone();
        const password = url.searchParams.get('password');
        const existing_auth = (_b = (_a = request.cookies.get(auth_cookie)) === null || _a === void 0 ? void 0 : _a.value) !== null && _b !== void 0 ? _b : '';
        const is_insecure_iframe = is_iframe && !is_secure;
        // `?password=` is how the CMS signs editors in (frontend redirect). It
        // is swapped for a cookie right away so it does not stay in the URL.
        const has_valid_password = !!password && checkPassword(password);
        if (has_valid_password && !is_insecure_iframe) {
            url.searchParams.delete('password');
            const response = NextResponse.redirect(url);
            response.cookies.set(auth_cookie, createAuthToken(), authCookieOptions(is_secure));
            return response;
        }
        let response;
        let site_id = default_site_id;
        const matched_site_id = valid_site_ids.find(s => pathname.startsWith(`/${s}/`) || pathname === `/${s}`);
        if (matched_site_id) {
            site_id = matched_site_id;
            response = NextResponse.next();
        }
        else {
            const rewrite_url = new URL(`/${default_site_id}${pathname.startsWith('/') ? '' : '/'}${pathname}`, request.url);
            response = NextResponse.rewrite(rewrite_url);
        }
        const full_url = `${protocol}://${host}${pathname}${search}`;
        response.headers.set('x-full-url', full_url);
        response.headers.set('x-pathname', pathname);
        response.headers.set('x-site-id', site_id);
        // without a cookie (http iframe) the password in the URL counts per request
        const is_authenticated = has_valid_password || isAuthenticated(existing_auth, site_id);
        response.headers.set('x-site-auth', is_authenticated ? 'true' : 'false');
        response.headers.delete('X-Frame-Options');
        response.headers.set('Content-Security-Policy', 'frame-ancestors *;');
        if (pathname.includes('/api')) {
            response.headers.set('Access-Control-Allow-Origin', '*');
            response.headers.set('Access-Control-Allow-Methods', 'GET,HEAD,PUT,PATCH,POST,DELETE');
            response.headers.set('Access-Control-Allow-Headers', (_c = request.headers.get('Access-Control-Request-Headers')) !== null && _c !== void 0 ? _c : 'Content-Type');
            response.headers.set('locale', site_id);
        }
        return response;
    };
}
