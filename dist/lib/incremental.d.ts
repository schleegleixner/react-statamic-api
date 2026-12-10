import { FlushChanges, FlushRelease, RebuildMode } from '../types/cms';
import { SourceRowType } from '../types/tiles';
export declare function parseRelease(body: any): FlushRelease;
export interface ReleaseInfo {
    release: string | null;
    updated_at: string | null;
}
export declare function readReleaseInfo(site_id: string): ReleaseInfo | null;
export declare function readRelease(site_id: string): string | null;
export declare function writeRelease(folder: string, release?: string): void;
export declare function prepareTemporaryFolder(temporary_folder: string, site_id: string, release: FlushRelease): RebuildMode;
export interface SourceData {
    hash: string | null;
    rows: SourceRowType[];
}
export declare function sourceDataPath(site_id: string, file_name: string): string;
export declare function readSourceData(site_id: string, file_name: string): SourceData | null;
export declare function fileNameFromPath(file_path: string): string;
export declare function needsTransfer(changes: FlushChanges | undefined, key: keyof FlushChanges, id: string, cached_path: string): boolean;
export declare function pruneOrphans(temporary_folder: string, data: any): void;
