var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import fs from 'fs';
import { getCachePath, isInsideCache, isSafeSegment } from '../utils/filesystem';
const not_found = (file_name) => new Response(`Die Datei ${file_name} ist nicht verfügbar.`, { status: 404 });
export default function responseDownload(file_name) {
    return __awaiter(this, void 0, void 0, function* () {
        // the name comes from the URL: a plain file name, nothing that leaves the folder
        if (!isSafeSegment(file_name)) {
            return not_found(String(file_name));
        }
        const file_path = getCachePath(false, 'source', file_name);
        if (!isInsideCache(file_path, 'default', 'source')) {
            return not_found(file_name);
        }
        try {
            const stats = yield fs.promises.stat(file_path);
            if (!stats.isFile()) {
                return not_found(file_name);
            }
        }
        catch (_a) {
            return not_found(file_name);
        }
        const file_buffer = yield fs.promises.readFile(file_path);
        const response = new Response(new Uint8Array(file_buffer));
        response.headers.set('Content-Type', 'application/octet-stream');
        response.headers.set('Content-Disposition', 
        // ASCII fallback plus RFC 5987 form, header values must not carry quotes or non-latin characters
        `attachment; filename="${file_name.replace(/[^\x20-\x7E]|["\\]/g, '_')}"; filename*=UTF-8''${encodeURIComponent(file_name)}`);
        return response;
    });
}
