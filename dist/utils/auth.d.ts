export declare const auth_cookie = "site_auth";
export declare const internal_auth_header = "x-internal-auth";
export declare function checkPassword(password: unknown): boolean;
export declare function createAuthToken(now?: number): string;
export declare function verifyAuthToken(token: unknown, now?: number): boolean;
export declare function authCookieOptions(is_secure: boolean): {
    path: string;
    httpOnly: boolean;
    secure: boolean;
    sameSite: "none" | "lax";
    maxAge: number;
};
export declare function isProtected(site_id?: string, is_protected?: boolean): boolean;
/**
 * Whether a visitor may see a site.
 *
 * @param token Value of the `site_auth` cookie. Since 1.14 this is a signed
 *              token; the plain password is no longer accepted here.
 */
export declare function isAuthenticated(token: string, site_id?: string, is_protected?: boolean): boolean;
export declare function getInternalAuthHeaders(): Record<string, string>;
/**
 * Whether a request may read content of a site: always for public sites,
 * otherwise with a valid login cookie or as an internal request of the server.
 * Only enforced in production builds, so local setups without a login keep
 * working.
 */
export declare function isRequestAuthorized(req: Request, site_id?: string): boolean;
export declare const unauthorized: () => Response;
