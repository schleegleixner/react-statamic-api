export declare function isSafeSegment(value: unknown): value is string;
export declare function isSafeSiteId(value: unknown): value is string;
export declare function isInsideCache(file_path: string, ...folder: (string | boolean | null | undefined)[]): boolean;
export declare function getCacheRootPath(site_id?: string | boolean | undefined): string;
export declare function ensureCacheFolder(site_id?: string): string;
export declare function removePath(target: string): void;
export declare function moveTemporaryFolder(temporary_folder: string, site_id: string): Promise<boolean>;
export declare function getCachePath(site_id?: string | boolean | null, content_type?: string, folder?: string | boolean, filename?: string | boolean): string;
export declare function getCachedFilePath(site_id: string | undefined, content_type: string | undefined, folder: string | boolean | undefined, id: string | number | boolean): string;
