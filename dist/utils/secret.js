// Compare two strings without leaking the position of the first difference
// through timing. Plain JS on purpose: this module is reachable from client
// bundles, so it must not pull in node's crypto.
export function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') {
        return false;
    }
    let diff = a.length ^ b.length;
    for (let i = 0; i < a.length; i++) {
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
    }
    return diff === 0 && b.length > 0;
}
// Secret of a request: `Authorization: Bearer <secret>`, with the query
// parameter as fallback for callers that have not switched yet.
export function getRequestSecret(req) {
    var _a, _b;
    const [scheme, token] = ((_a = req.headers.get('authorization')) !== null && _a !== void 0 ? _a : '').split(' ');
    if ((scheme === null || scheme === void 0 ? void 0 : scheme.toLowerCase()) === 'bearer' && token) {
        return token;
    }
    return (_b = new URL(req.url).searchParams.get('secret')) !== null && _b !== void 0 ? _b : '';
}
// Mask configured secrets in a text before it is logged.
export function redactSecrets(text) {
    return [process.env.API_SECRET, process.env.CMS_API_PASSWORD]
        .filter((secret) => !!secret)
        .flatMap(secret => [secret, encodeURIComponent(secret)])
        .reduce((result, secret) => result.split(secret).join('***'), text);
}
