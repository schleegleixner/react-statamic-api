import { NextRequest, NextResponse } from 'next/server';
export interface ProxyConfig {
    siteIds?: string[];
    defaultSiteId?: string;
    /** @deprecated Ignored since 1.14: the password comes from `PASSWORD` only, because the login cookie is signed with it. */
    password?: string;
}
export default function createProxy(config?: ProxyConfig): (request: NextRequest) => NextResponse<unknown>;
