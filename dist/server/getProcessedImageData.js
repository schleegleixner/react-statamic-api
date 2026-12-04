var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
import { getCachePath } from '../utils/filesystem';
import fs from 'fs';
import path from 'path';
// upper limit of cached sizes per image, further sizes are rendered but not stored
const max_derivatives = 64;
function canStoreDerivative(cache_dir, base) {
    return __awaiter(this, void 0, void 0, function* () {
        try {
            const entries = yield fs.promises.readdir(cache_dir);
            return (entries.filter(entry => entry.startsWith(`${base}_`)).length <
                max_derivatives);
        }
        catch (_a) {
            return false;
        }
    });
}
export default function getProcessedImageData() {
    return __awaiter(this, arguments, void 0, function* (site_id = 'default', sharp, file_name, width, height = null, quality = 80) {
        if (typeof window !== 'undefined') {
            throw new Error('processImageData cannot be run in the browser');
        }
        if (!file_name || (Array.isArray(file_name) && file_name.length === 0)) {
            return false;
        }
        const src_path = getCachePath(site_id, 'images', path.basename(file_name));
        const cache_dir = getCachePath(site_id, 'images', 'processed');
        const base = path.basename(src_path, path.extname(src_path));
        const deriv_name = `${base}_${width}x${height !== null && height !== void 0 ? height : 'auto'}_q${quality}.jpg`;
        const cache_path = path.join(cache_dir, deriv_name);
        try {
            yield fs.promises.mkdir(cache_dir, { recursive: true });
            try {
                const cached_file = yield fs.promises.readFile(cache_path);
                return cached_file;
            }
            catch (_a) {
                // no cached file, continue
            }
            const buffer = yield fs.promises.readFile(src_path);
            if (!sharp) {
                return buffer;
            }
            const data = yield sharp(buffer)
                .resize(width, height)
                .jpeg({ quality })
                .toBuffer();
            if (yield canStoreDerivative(cache_dir, base)) {
                fs.writeFile(cache_path, new Uint8Array(data), () => void 0);
            }
            return data;
        }
        catch (_b) {
            return false;
        }
    });
}
